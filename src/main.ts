// Ecosys - Main Game File
import { Game } from './game/Game';
import { Storage } from './utils/storage';

// Main game instance
let game: Game | null = null;

// DOM Elements
const gameContainer = document.getElementById('game-container');
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

// Ecosystem definitions
const ECOSYSTEMS: Record<string, any> = {
  forest: {
    name: 'Forest',
    description: 'A temperate forest with diverse life.',
    species: [
      { type: 'tree', name: 'Tree', emoji: '🌳', role: 'producer' as const, max: 10, count: 0, color: '#2E8B57', sprite: 'tree' },
      { type: 'bush', name: 'Bush', emoji: '🌿', role: 'producer' as const, max: 15, count: 0, color: '#228B22', sprite: 'bush' },
      { type: 'mushroom', name: 'Mushroom', emoji: '🍄', role: 'decomposer' as const, max: 8, count: 0, color: '#8B4513', sprite: 'mushroom' },
      { type: 'rabbit', name: 'Rabbit', emoji: '🐇', role: 'herbivore' as const, max: 12, count: 0, color: '#FFD700', sprite: 'rabbit' },
      { type: 'deer', name: 'Deer', emoji: '🦌', role: 'herbivore' as const, max: 8, count: 0, color: '#8B4513', sprite: 'deer' },
      { type: 'squirrel', name: 'Squirrel', emoji: '🐿️', role: 'omnivore' as const, max: 10, count: 0, color: '#FF8C00', sprite: 'squirrel' },
      { type: 'wolf', name: 'Wolf', emoji: '🐺', role: 'carnivore' as const, max: 5, count: 0, color: '#808080', sprite: 'wolf' },
      { type: 'fox', name: 'Fox', emoji: '🦊', role: 'carnivore' as const, max: 6, count: 0, color: '#FF6347', sprite: 'fox' },
      { type: 'bear', name: 'Bear', emoji: '🐻', role: 'omnivore' as const, max: 3, count: 0, color: '#000000', sprite: 'bear' },
      { type: 'eagle', name: 'Eagle', emoji: '🦅', role: 'carnivore' as const, max: 4, count: 0, color: '#808080', sprite: 'eagle' }
    ],
    resources: [
      { type: 'food', name: 'Food', emoji: '🌿', max: 100, color: '#2E8B57' },
      { type: 'water', name: 'Water', emoji: '💧', max: 100, color: '#1E90FF' },
      { type: 'space', name: 'Space', emoji: '🏞️', max: 200, color: '#808080' }
    ],
    policies: [
      { type: 'no_hunting', name: 'No Hunting', description: 'Carnivores cannot kill herbivores', cost: 2, duration: 10 },
      { type: 'protect_trees', name: 'Protect Trees', description: 'Trees cannot be destroyed', cost: 1, duration: -1 },
      { type: 'water_rationing', name: 'Water Rationing', description: 'Water consumption -50%', cost: 1, duration: 5 },
      { type: 'fertilize', name: 'Fertilize', description: 'Food production +30%', cost: 2, duration: 3 },
      { type: 'carnivore_quota', name: 'Carnivore Quota', description: 'Limit carnivores to 50%', cost: 1, duration: -1 },
      { type: 'population_boost', name: 'Population Boost', description: 'Add 3 random species', cost: 2, duration: 0 },
      { type: 'cull', name: 'Cull', description: 'Remove 5 of a species', cost: 3, duration: 0 }
    ]
  },
  desert: {
    name: 'Desert',
    description: 'A harsh desert where survival is tough.',
    species: [
      { type: 'cactus', name: 'Cactus', emoji: '🌵', role: 'producer' as const, max: 10, count: 0, color: '#2E8B57', sprite: 'cactus' },
      { type: 'shrub', name: 'Shrub', emoji: '🌱', role: 'producer' as const, max: 12, count: 0, color: '#228B22', sprite: 'shrub' },
      { type: 'scorpion', name: 'Scorpion', emoji: '🦂', role: 'carnivore' as const, max: 8, count: 0, color: '#000000', sprite: 'scorpion' },
      { type: 'rat', name: 'Rat', emoji: '🐀', role: 'omnivore' as const, max: 10, count: 0, color: '#808080', sprite: 'rat' },
      { type: 'snake', name: 'Snake', emoji: '🐍', role: 'carnivore' as const, max: 6, count: 0, color: '#FFD700', sprite: 'snake' },
      { type: 'vulture', name: 'Vulture', emoji: '🦅', role: 'carnivore' as const, max: 5, count: 0, color: '#808080', sprite: 'vulture' },
      { type: 'camel', name: 'Camel', emoji: '🐪', role: 'herbivore' as const, max: 4, count: 0, color: '#FFD700', sprite: 'camel' },
      { type: 'lizard', name: 'Lizard', emoji: '🦎', role: 'omnivore' as const, max: 7, count: 0, color: '#808080', sprite: 'lizard' },
      { type: 'beetle', name: 'Beetle', emoji: '🐞', role: 'decomposer' as const, max: 8, count: 0, color: '#000000', sprite: 'beetle' },
      { type: 'hyena', name: 'Hyena', emoji: '🐺', role: 'carnivore' as const, max: 5, count: 0, color: '#808080', sprite: 'hyena' }
    ],
    resources: [
      { type: 'food', name: 'Food', emoji: '🌿', max: 60, color: '#2E8B57' },
      { type: 'water', name: 'Water', emoji: '💧', max: 40, color: '#1E90FF' },
      { type: 'space', name: 'Space', emoji: '🏜️', max: 200, color: '#FFD700' }
    ],
    policies: [
      { type: 'no_hunting', name: 'No Hunting', description: 'Carnivores cannot kill herbivores', cost: 2, duration: 10 },
      { type: 'protect_plants', name: 'Protect Plants', description: 'Plants cannot be destroyed', cost: 1, duration: -1 },
      { type: 'water_rationing', name: 'Water Rationing', description: 'Water consumption -50%', cost: 1, duration: 5 },
      { type: 'shade', name: 'Shade', description: 'Reduce temperature impact', cost: 2, duration: 10 },
      { type: 'oasis', name: 'Oasis', description: 'Create water source', cost: 3, duration: 0 },
      { type: 'population_boost', name: 'Population Boost', description: 'Add 3 random species', cost: 2, duration: 0 },
      { type: 'cull', name: 'Cull', description: 'Remove 5 of a species', cost: 3, duration: 0 }
    ]
  },
  island: {
    name: 'Island',
    description: 'An isolated island paradise.',
    species: [
      { type: 'palm_tree', name: 'Palm Tree', emoji: '🌴', role: 'producer' as const, max: 8, count: 0, color: '#2E8B57', sprite: 'palm_tree' },
      { type: 'fern', name: 'Fern', emoji: '🌿', role: 'producer' as const, max: 12, count: 0, color: '#228B22', sprite: 'fern' },
      { type: 'crab', name: 'Crab', emoji: '🦀', role: 'omnivore' as const, max: 10, count: 0, color: '#FF6347', sprite: 'crab' },
      { type: 'bird', name: 'Bird', emoji: '🐦', role: 'omnivore' as const, max: 12, count: 0, color: '#FFD700', sprite: 'bird' },
      { type: 'hermit_crab', name: 'Hermit Crab', emoji: '🦀', role: 'decomposer' as const, max: 8, count: 0, color: '#808080', sprite: 'hermit_crab' },
      { type: 'fish', name: 'Fish', emoji: '🐟', role: 'herbivore' as const, max: 15, count: 0, color: '#FF6347', sprite: 'fish' },
      { type: 'shark', name: 'Shark', emoji: '🦈', role: 'carnivore' as const, max: 4, count: 0, color: '#808080', sprite: 'shark' },
      { type: 'turtle', name: 'Turtle', emoji: '🐢', role: 'herbivore' as const, max: 6, count: 0, color: '#2E8B57', sprite: 'turtle' },
      { type: 'seagull', name: 'Seagull', emoji: '🕊️', role: 'omnivore' as const, max: 8, count: 0, color: '#FFFFFF', sprite: 'seagull' },
      { type: 'human', name: 'Human', emoji: '👨', role: 'omnivore' as const, max: 2, count: 0, color: '#FFD700', sprite: 'human' }
    ],
    resources: [
      { type: 'food', name: 'Food', emoji: '🌿', max: 80, color: '#2E8B57' },
      { type: 'water', name: 'Water', emoji: '💧', max: 120, color: '#1E90FF' },
      { type: 'space', name: 'Space', emoji: '🏝️', max: 180, color: '#F5DEB3' }
    ],
    policies: [
      { type: 'fishing_ban', name: 'Fishing Ban', description: 'Cannot remove fish', cost: 2, duration: 10 },
      { type: 'protect_trees', name: 'Protect Trees', description: 'Trees cannot be destroyed', cost: 1, duration: -1 },
      { type: 'rain_dance', name: 'Rain Dance', description: 'Increase rain chance', cost: 2, duration: 5 },
      { type: 'fertilize', name: 'Fertilize', description: 'Food production +30%', cost: 2, duration: 3 },
      { type: 'hunting_ban', name: 'Hunting Ban', description: 'Carnivores cannot kill', cost: 2, duration: 10 },
      { type: 'population_boost', name: 'Population Boost', description: 'Add 3 random species', cost: 2, duration: 0 },
      { type: 'cull', name: 'Cull', description: 'Remove 5 of a species', cost: 3, duration: 0 }
    ]
  },
  lab: {
    name: 'Lab',
    description: 'A microscopic ecosystem under the microscope.',
    species: [
      { type: 'bacteria', name: 'Bacteria', emoji: '🦠', role: 'producer' as const, max: 20, count: 0, color: '#2E8B57', sprite: 'bacteria' },
      { type: 'microbe', name: 'Microbe', emoji: '🧫', role: 'herbivore' as const, max: 15, count: 0, color: '#1E90FF', sprite: 'microbe' },
      { type: 'virus', name: 'Virus', emoji: '🦠', role: 'carnivore' as const, max: 10, count: 0, color: '#FF0000', sprite: 'virus' },
      { type: 'enzyme', name: 'Enzyme', emoji: '🧪', role: 'decomposer' as const, max: 12, count: 0, color: '#9400D3', sprite: 'enzyme' },
      { type: 'amoeba', name: 'Amoeba', emoji: '🪸', role: 'omnivore' as const, max: 8, count: 0, color: '#808080', sprite: 'amoeba' }
    ],
    resources: [
      { type: 'nutrient', name: 'Nutrients', emoji: '🧪', max: 100, color: '#9400D3' },
      { type: 'light', name: 'Light', emoji: '💡', max: 100, color: '#FFD700' },
      { type: 'space', name: 'Space', emoji: '🔬', max: 150, color: '#FFFFFF' }
    ],
    policies: [
      { type: 'sterilize', name: 'Sterilize', description: 'Remove all viruses', cost: 3, duration: 0 },
      { type: 'enhance_light', name: 'Enhance Light', description: 'Light +50%', cost: 2, duration: 5 },
      { type: 'nutrient_boost', name: 'Nutrient Boost', description: 'Nutrients +30%', cost: 2, duration: 3 },
      { type: 'containment', name: 'Containment', description: 'Limit virus spread', cost: 1, duration: -1 },
      { type: 'population_boost', name: 'Population Boost', description: 'Add 3 random species', cost: 2, duration: 0 }
    ]
  },
  scifi: {
    name: 'Sci-Fi',
    description: 'An alien ecosystem with strange lifeforms.',
    species: [
      { type: 'alien_plant', name: 'Alien Plant', emoji: '🌱', role: 'producer' as const, max: 10, count: 0, color: '#9400D3', sprite: 'alien_plant' },
      { type: 'crystal', name: 'Crystal', emoji: '✨', role: 'producer' as const, max: 8, count: 0, color: '#1E90FF', sprite: 'crystal' },
      { type: 'robot_sheep', name: 'Robot Sheep', emoji: '🤖', role: 'herbivore' as const, max: 12, count: 0, color: '#FFFFFF', sprite: 'robot_sheep' },
      { type: 'robot_wolf', name: 'Robot Wolf', emoji: '🤖', role: 'carnivore' as const, max: 6, count: 0, color: '#808080', sprite: 'robot_wolf' },
      { type: 'nanobot', name: 'Nanobot', emoji: '🪨', role: 'decomposer' as const, max: 10, count: 0, color: '#C0C0C0', sprite: 'nanobot' },
      { type: 'cyborg', name: 'Cyborg', emoji: '👽', role: 'omnivore' as const, max: 5, count: 0, color: '#FFD700', sprite: 'cyborg' }
    ],
    resources: [
      { type: 'energy', name: 'Energy', emoji: '⚡', max: 100, color: '#FFD700' },
      { type: 'minerals', name: 'Minerals', emoji: '🪨', max: 100, color: '#808080' },
      { type: 'space', name: 'Space', emoji: '🚀', max: 180, color: '#000000' }
    ],
    policies: [
      { type: 'energy_boost', name: 'Energy Boost', description: 'Energy +50%', cost: 2, duration: 5 },
      { type: 'shield', name: 'Shield', description: 'Protect from energy storms', cost: 2, duration: 10 },
      { type: 'replication', name: 'Replication', description: 'All species +10%', cost: 3, duration: 0 },
      { type: 'purge', name: 'Purge', description: 'Remove all of one species', cost: 4, duration: 0 },
      { type: 'population_boost', name: 'Population Boost', description: 'Add 3 random species', cost: 2, duration: 0 }
    ]
  }
};

// Initialize the game
function initGame(ecosystemType: string, mode: string = 'creative') {
  const ecosystem = ECOSYSTEMS[ecosystemType];
  
  // Set canvas size
  const resizeCanvas = () => {
    const container = document.getElementById('game-container');
    if (container) {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight - 100; // Account for HUD and toolbar
    }
  };
  
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  
  // Initialize game
  game = new Game(canvas, ctx, ecosystem, mode);
  game.init();
  
  // Hide menu and show game
  const menuElement = document.getElementById('menu');
  if (menuElement) menuElement.classList.add('hidden');
  if (gameContainer) gameContainer.classList.remove('hidden');
  
  // Start game loop
  game.start();
}

// Initialize menu
function initMenu() {
  const ecosystemButtons = document.querySelectorAll('.ecosystem-btn');
  const modeButtons = document.querySelectorAll('.mode-btn');
  
  ecosystemButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const ecosystem = btn.getAttribute('data-ecosystem');
      const mode = document.querySelector('.mode-btn.active')?.getAttribute('data-mode') || 'creative';
      if (ecosystem) {
        initGame(ecosystem, mode);
      }
    });
  });
  
  modeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      modeButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
  
  // Set first mode as active
  if (modeButtons.length > 0) {
    (modeButtons[0] as HTMLElement).classList.add('active');
  }
}

// Initialize the application
function init() {
  initMenu();
  
  // Load saved game if exists
  const savedGame = Storage.loadGame();
  if (savedGame) {
    console.log('Saved game found:', savedGame);
  }
}

// Start the app
init();
