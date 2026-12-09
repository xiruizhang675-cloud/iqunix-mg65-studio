import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AppSettings,
  AutoSwitchRule,
  KeyboardSnapshot,
  MgSeries,
  Profile,
  StoreData,
} from '../shared/types';
import { pickModelForDetectedSeries } from '../shared/models';

const DEFAULT_STORE: StoreData = {
  settings: {
    selectedModelId: 'mg65-pro',
    theme: 'light',
    minimizeToTray: false,
    autoSwitchEnabled: false,
    activeProfileId: null,
    fallbackProfileId: null,
  },
  profiles: [],
  rules: [],
  factoryBackup: null,
};

export class LocalStore {
  private filePath: string;
  private data: StoreData;

  constructor(userDataDir: string) {
    this.filePath = path.join(userDataDir, 'mg65-studio-store.json');
    this.data = this.load();
  }

  private load(): StoreData {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<StoreData>;
        return {
          settings: { ...DEFAULT_STORE.settings, ...(parsed.settings ?? {}) },
          profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
          rules: Array.isArray(parsed.rules) ? parsed.rules : [],
          factoryBackup: parsed.factoryBackup ?? null,
        };
      }
    } catch {
      // ignore corrupted store and recreate
    }
    return structuredClone(DEFAULT_STORE);
  }

  private persist(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
  }

  public getData(): StoreData {
    return structuredClone(this.data);
  }

  public ensureFactoryBackup(
    snapshot: KeyboardSnapshot,
    detectedSeries?: MgSeries | null,
  ): boolean {
    let changed = false;

    if (detectedSeries) {
      const nextModel = pickModelForDetectedSeries(
        detectedSeries,
        this.data.settings.selectedModelId,
      );
      if (nextModel !== this.data.settings.selectedModelId) {
        this.data.settings.selectedModelId = nextModel;
        changed = true;
      }
    }

    if (!this.data.factoryBackup) {
      this.data.factoryBackup = {
        capturedAt: new Date().toISOString(),
        protocolVersion: snapshot.protocolVersion,
        keymaps: structuredClone(snapshot.keymaps),
        encoders: structuredClone(snapshot.encoders),
        lighting: structuredClone(snapshot.lighting),
        macros: structuredClone(snapshot.macros),
      };
      changed = true;
    }

    if (this.data.profiles.length === 0) {
      const now = new Date().toISOString();
      const id = crypto.randomUUID();
      this.data.profiles.push({
        id,
        name: '出厂默认方案',
        description: '首次连接 MG65 时自动读取并归档的原始配置',
        color: '#996152',
        createdAt: now,
        updatedAt: now,
        keymaps: structuredClone(snapshot.keymaps),
        encoders: structuredClone(snapshot.encoders),
        lighting: structuredClone(snapshot.lighting),
        macros: structuredClone(snapshot.macros),
      });
      this.data.settings.activeProfileId = id;
      this.data.settings.fallbackProfileId = id;
      changed = true;
    }

    if (changed) this.persist();
    return changed;
  }

  public saveProfile(
    input: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  ): StoreData {
    const now = new Date().toISOString();
    if (input.id) {
      const idx = this.data.profiles.findIndex((p) => p.id === input.id);
      if (idx >= 0) {
        this.data.profiles[idx] = {
          ...this.data.profiles[idx],
          ...input,
          id: input.id,
          updatedAt: now,
        };
        this.persist();
        return this.getData();
      }
    }

    const created: Profile = {
      ...input,
      id: input.id || crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    this.data.profiles.push(created);
    this.persist();
    return this.getData();
  }

  public deleteProfile(id: string): StoreData {
    this.data.profiles = this.data.profiles.filter((p) => p.id !== id);
    this.data.rules = this.data.rules.filter((r) => r.profileId !== id);
    if (this.data.settings.activeProfileId === id) {
      this.data.settings.activeProfileId = this.data.profiles[0]?.id ?? null;
    }
    if (this.data.settings.fallbackProfileId === id) {
      this.data.settings.fallbackProfileId = this.data.profiles[0]?.id ?? null;
    }
    this.persist();
    return this.getData();
  }

  public getProfile(id: string): Profile | undefined {
    return this.data.profiles.find((p) => p.id === id);
  }

  public saveRules(rules: AutoSwitchRule[]): StoreData {
    this.data.rules = structuredClone(rules);
    this.persist();
    return this.getData();
  }

  public updateSettings(patch: Partial<AppSettings>): StoreData {
    this.data.settings = { ...this.data.settings, ...patch };
    this.persist();
    return this.getData();
  }
}
