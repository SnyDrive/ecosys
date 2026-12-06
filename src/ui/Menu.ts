// Menu.ts - Menu system (for future expansion)

export class Menu {
  constructor() {
    // Menu logic can be added here
  }
  
  static showMainMenu() {
    const menu = document.getElementById('menu');
    const gameContainer = document.getElementById('game-container');
    
    if (menu && gameContainer) {
      menu.classList.remove('hidden');
      gameContainer.classList.add('hidden');
    }
  }
}
