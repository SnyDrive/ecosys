// storage.ts - Local storage management for Ecosys

const STORAGE_KEY = 'ecosys_save';

export class Storage {
  static saveGame(data: any) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('Failed to save game:', e);
      return false;
    }
  }

  static loadGame(): any | null {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.error('Failed to load game:', e);
      return null;
    }
  }

  static deleteGame() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (e) {
      console.error('Failed to delete game:', e);
      return false;
    }
  }

  static hasSave(): boolean {
    return localStorage.getItem(STORAGE_KEY) !== null;
  }
}
