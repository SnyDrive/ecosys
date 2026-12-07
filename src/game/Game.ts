// Game.ts - Core game logic
import type { Species, Resource, Policy, Event } from '../types';
import { Storage } from '../utils/storage';

// Event definitions
const EVENTS: Event[] = [
  {
    type: 'drought',
    name: 'Sécheresse',
    description: 'Eau -50% pendant 5 tours',
    effect: (game: Game) => {
      game.water *= 0.5;
      game.addEventLog(`⚠️ Sécheresse: Eau -50%`);
    },
    duration: 5,
    probability: 0.05
  },
  {
    type: 'heavy_rain',
    name: 'Pluie abondante',
    description: 'Eau +100% pendant 3 tours',
    effect: (game: Game) => {
      game.water *= 2;
      game.addEventLog(`☔ Pluie abondante: Eau +100%`);
    },
    duration: 3,
    probability: 0.05
  },
  {
    type: 'plague',
    name: 'Épidémie',
    description: 'Une espèce perd 30% de sa population',
    effect: (game: Game) => {
      const species = game.species.filter(s => s.count > 0);
      if (species.length > 0) {
        const randomSpecies = species[Math.floor(Math.random() * species.length)];
        const loss = Math.ceil(randomSpecies.count * 0.3);
        randomSpecies.count -= loss;
        game.addEventLog(`🦠 Épidémie: ${randomSpecies.name} -${loss}`);
      }
    },
    duration: 0,
    probability: 0.04
  },
  {
    type: 'migration',
    name: 'Migration',
    description: '+5 individus d\'une espèce aléatoire',
    effect: (game: Game) => {
      const species = game.species.filter(s => s.max > s.count);
      if (species.length > 0) {
        const randomSpecies = species[Math.floor(Math.random() * species.length)];
        const add = Math.min(5, randomSpecies.max - randomSpecies.count);
        randomSpecies.count += add;
        game.addEventLog(`🚶 Migration: ${randomSpecies.name} +${add}`);
      }
    },
    duration: 0,
    probability: 0.07
  },
  {
    type: 'heatwave',
    name: 'Canicule',
    description: 'Température ↑, reproduction -20%',
    effect: (game: Game) => {
      game.temperature += 10;
      game.reproductionRate *= 0.8;
      game.addEventLog(`🔥 Canicule: Température ↑, reproduction -20%`);
    },
    duration: 3,
    probability: 0.05
  },
  {
    type: 'fire',
    name: 'Feu de forêt',
    description: '-40% des producteurs',
    effect: (game: Game) => {
      const producers = game.species.filter(s => s.role === 'producer' && s.count > 0);
      producers.forEach(p => {
        const loss = Math.ceil(p.count * 0.4);
        p.count -= loss;
      });
      game.addEventLog(`🔥 Feu de forêt: Producteurs -40%`);
    },
    duration: 0,
    probability: 0.03
  }
];

export class Game {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  ecosystem: any;
  mode: string;
  
  // Game state
  species: Species[] = [];
  resources: Resource[] = [];
  policies: Policy[] = [];
  activePolicies: { policy: Policy; turnsLeft: number }[] = [];
  
  // Game variables
  width: number = 20;
  height: number = 20;
  cellSize: number = 32;
  
  // Score
  score: number = 0;
  
  // Resources
  food: number = 100;
  water: number = 100;
  space: number = 200;
  temperature: number = 20;
  light: number = 100;
  turn: number = 1;
  actionsRemaining: number = 5;
  
  // Grid
  grid: number[][] = [];
  
  // Game loop
  animationFrameId: number = 0;
  isRunning: boolean = false;
  isPaused: boolean = false;
  
  // UI elements
  hudElements: {
    foodBar: HTMLElement | null;
    waterBar: HTMLElement | null;
    tempBar: HTMLElement | null;
    foodValue: HTMLElement | null;
    waterValue: HTMLElement | null;
    tempValue: HTMLElement | null;
    turnCounter: HTMLElement | null;
    actionsRemaining: HTMLElement | null;
    scoreCounter: HTMLElement | null;
    speciesGrid: HTMLElement | null;
    resourceGrid: HTMLElement | null;
    policyGrid: HTMLElement | null;
    eventLog: HTMLElement | null;
  } = {
    foodBar: null,
    waterBar: null,
    tempBar: null,
    foodValue: null,
    waterValue: null,
    tempValue: null,
    turnCounter: null,
    actionsRemaining: null,
    scoreCounter: null,
    speciesGrid: null,
    resourceGrid: null,
    policyGrid: null,
    eventLog: null
  };
  
  // Event log
  eventLogs: string[] = [];
  
  // Reproduction rate
  reproductionRate: number = 1.0;
  
  // Selected tool
  selectedTool: { type: string; data: any } | null = null;
  
  // Predation animations
  predationAnimations: { x: number; y: number; hunter: Species; prey: Species; frame: number }[] = [];

  constructor(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, ecosystem: any, mode: string) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.ecosystem = ecosystem;
    this.mode = mode;
    
    // Initialize species and resources from ecosystem
    this.species = JSON.parse(JSON.stringify(ecosystem.species)).map((s: any) => ({
      ...s,
      count: 0
    }));
    this.resources = JSON.parse(JSON.stringify(ecosystem.resources));
    this.policies = JSON.parse(JSON.stringify(ecosystem.policies));
    
    // Initialize grid
    this.grid = Array(this.height).fill(0).map(() => Array(this.width).fill(0));
    
    // Random initial placement
    this.randomizeInitialPlacement();
  }

  init() {
    // Get UI elements
    this.hudElements = {
      foodBar: document.getElementById('food-bar'),
      waterBar: document.getElementById('water-bar'),
      tempBar: document.getElementById('temp-bar'),
      foodValue: document.getElementById('food-value'),
      waterValue: document.getElementById('water-value'),
      tempValue: document.getElementById('temp-value'),
      turnCounter: document.getElementById('turn-counter'),
      actionsRemaining: document.getElementById('actions-remaining'),
      scoreCounter: document.getElementById('score-counter'),
      speciesGrid: document.getElementById('species-grid'),
      resourceGrid: document.getElementById('resource-grid'),
      policyGrid: document.getElementById('policy-grid'),
      eventLog: document.getElementById('event-log')?.querySelector('.log-entries') || null
    };
    
    // Setup UI
    this.setupToolbar();
    this.updateHUD();
    
    // Setup canvas events
    this.setupCanvasEvents();
    
    // Setup button events
    this.setupButtonEvents();
  }

  randomizeInitialPlacement() {
    // Place some random species and resources
    const totalInitial = 50; // Increased from 30
    const availableSpecies = this.species.filter(s => s.max > 0);
    
    for (let i = 0; i < totalInitial; i++) {
      const species = availableSpecies[Math.floor(Math.random() * availableSpecies.length)];
      if (species.count < species.max) {
        species.count++;
        const x = Math.floor(Math.random() * this.width);
        const y = Math.floor(Math.random() * this.height);
        if (this.grid[y][x] === 0) {
          this.grid[y][x] = this.species.indexOf(species) + 1; // +1 because 0 = empty
        }
      }
    }
    
    // Set initial resources - start with max
    this.food = this.resources.find(r => r.type === 'food')?.max || 100;
    this.water = this.resources.find(r => r.type === 'water')?.max || 100;
    this.space = this.resources.find(r => r.type === 'space')?.max || 200;
    
    // Add some producers to ensure food production
    const producers = this.species.filter(s => s.role === 'producer');
    producers.forEach(p => {
      if (p.count < Math.min(5, p.max)) {
        p.count = Math.min(5, p.max);
      }
    });
  }

  setupToolbar() {
    // Species buttons
    if (this.hudElements.speciesGrid) {
      this.hudElements.speciesGrid.innerHTML = '';
      this.species.forEach(species => {
        const btn = document.createElement('button');
        btn.className = 'species-btn';
        btn.innerHTML = `
          <span class="emoji">${species.emoji}</span>
          <span class="name">${species.name}</span>
          <span class="count">${species.count}/${species.max}</span>
        `;
        btn.addEventListener('click', () => {
          this.selectTool('species', species);
        });
        this.hudElements.speciesGrid?.appendChild(btn);
      });
    }
    
    // Resource buttons
    if (this.hudElements.resourceGrid) {
      this.hudElements.resourceGrid.innerHTML = '';
      this.resources.forEach(resource => {
        const btn = document.createElement('button');
        btn.className = 'resource-btn';
        btn.innerHTML = `
          <span class="emoji">${resource.emoji}</span>
          <span class="name">${resource.name}</span>
        `;
        btn.addEventListener('click', () => {
          this.selectTool('resource', resource);
        });
        this.hudElements.resourceGrid?.appendChild(btn);
      });
    }
    
    // Policy buttons
    if (this.hudElements.policyGrid) {
      this.hudElements.policyGrid.innerHTML = '';
      this.policies.forEach(policy => {
        const btn = document.createElement('button');
        btn.className = 'policy-btn';
        btn.innerHTML = `
          <span class="name">${policy.name}</span>
          <span class="cost">(${policy.cost})</span>
        `;
        btn.addEventListener('click', () => {
          if (this.actionsRemaining >= policy.cost) {
            this.activatePolicy(policy);
          }
        });
        this.hudElements.policyGrid?.appendChild(btn);
      });
    }
  }

  setupCanvasEvents() {
    this.canvas.addEventListener('click', (e) => {
      if (this.isPaused || !this.selectedTool) return;
      
      const rect = this.canvas.getBoundingClientRect();
      const x = Math.floor((e.clientX - rect.left) / this.cellSize);
      const y = Math.floor((e.clientY - rect.top) / this.cellSize);
      
      if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
        this.placeTool(x, y);
      }
    });
    
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = Math.floor((e.clientX - rect.left) / this.cellSize);
      const y = Math.floor((e.clientY - rect.top) / this.cellSize);
      
      // Highlight cell
      this.highlightCell(x, y);
    });
  }

  setupButtonEvents() {
    // Menu button
    const menuBtn = document.getElementById('menu-btn');
    menuBtn?.addEventListener('click', () => {
      this.togglePause();
    });
    
    // Pause button
    const pauseBtn = document.getElementById('pause-btn');
    pauseBtn?.addEventListener('click', () => {
      this.togglePause();
    });
    
    // Resume button
    const resumeBtn = document.getElementById('resume-btn');
    resumeBtn?.addEventListener('click', () => {
      this.togglePause();
    });
    
    // Save button
    const saveBtn = document.getElementById('save-btn');
    saveBtn?.addEventListener('click', () => {
      Storage.saveGame(this.getSaveData());
      this.addEventLog('💾 Game saved');
    });
    
    // Quit button
    const quitBtn = document.getElementById('quit-btn');
    quitBtn?.addEventListener('click', () => {
      this.quitGame();
    });
    
    // End Turn button
    const endTurnBtn = document.getElementById('end-turn-btn');
    endTurnBtn?.addEventListener('click', () => {
      this.forceNextTurn();
    });
  }
  
  forceNextTurn() {
    this.nextTurn();
  }

  selectTool(type: string, data: any) {
    this.selectedTool = { type, data };
    this.addEventLog(`Selected: ${data.name}`);
  }

  placeTool(x: number, y: number) {
    if (this.actionsRemaining <= 0) {
      this.addEventLog('⚠️ No actions remaining!');
      return;
    }
    
    if (this.selectedTool?.type === 'species') {
      const species = this.selectedTool.data as Species;
      if (species.count < species.max) {
        // Check if cell is empty
        if (this.grid[y][x] === 0) {
          this.grid[y][x] = this.species.indexOf(species) + 1;
          species.count++;
          this.actionsRemaining--;
          this.addEventLog(`+1 ${species.name} at (${x},${y})`);
          this.updateToolbar();
        } else {
          this.addEventLog('⚠️ Cell occupied!');
        }
      } else {
        this.addEventLog(`⚠️ Max ${species.name} reached!`);
      }
    } else if (this.selectedTool?.type === 'resource') {
      const resource = this.selectedTool.data as Resource;
      if (resource.type === 'food' && this.food < (this.resources.find(r => r.type === 'food')?.max || 100)) {
        this.food += 10;
        this.actionsRemaining--;
        this.addEventLog(`+10 Food`);
      } else if (resource.type === 'water' && this.water < (this.resources.find(r => r.type === 'water')?.max || 100)) {
        this.water += 10;
        this.actionsRemaining--;
        this.addEventLog(`+10 Water`);
      } else if (resource.type === 'space' && this.space < (this.resources.find(r => r.type === 'space')?.max || 200)) {
        this.space += 20;
        this.actionsRemaining--;
        this.addEventLog(`+20 Space`);
      } else {
        this.addEventLog(`⚠️ Max ${resource.name} reached!`);
      }
    }
    
    this.updateHUD();
    this.render();
    
    if (this.actionsRemaining <= 0) {
      this.nextTurn();
    }
  }

  activatePolicy(policy: Policy) {
    this.actionsRemaining -= policy.cost;
    this.activePolicies.push({ policy, turnsLeft: policy.duration === -1 ? -1 : policy.duration });
    this.addEventLog(`📜 ${policy.name} activated`);
    this.updateHUD();
    this.render();
    
    // Apply immediate effects
    this.applyPolicyEffects(policy);
    
    if (this.actionsRemaining <= 0) {
      this.nextTurn();
    }
  }

  applyPolicyEffects(policy: Policy) {
    switch (policy.type) {
      case 'no_hunting':
        this.addEventLog('🚫 Carnivores can no longer hunt');
        break;
      case 'protect_trees':
      case 'protect_plants':
        this.addEventLog(`🛡️ ${policy.name.split(' ')[1]} are now protected`);
        break;
      case 'water_rationing':
        this.addEventLog('💧 Water consumption reduced');
        break;
      case 'fertilize':
        this.food *= 1.3;
        this.addEventLog('🌿 Food production boosted');
        break;
      case 'population_boost':
        const availableSpecies = this.species.filter(s => s.count < s.max);
        if (availableSpecies.length > 0) {
          for (let i = 0; i < 3; i++) {
            const species = availableSpecies[Math.floor(Math.random() * availableSpecies.length)];
            species.count++;
          }
          this.addEventLog('📈 +3 random species');
        }
        break;
      case 'cull':
        // Will be handled in nextTurn
        break;
      default:
        this.addEventLog(`✨ ${policy.name} effect applied`);
    }
  }

  highlightCell(x: number, y: number) {
    // Clear previous highlight
    this.render();
    
    // Draw highlight
    if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
      this.ctx.fillStyle = 'rgba(46, 139, 87, 0.3)';
      this.ctx.fillRect(x * this.cellSize, y * this.cellSize, this.cellSize, this.cellSize);
      
      // Draw cell info
      const cellValue = this.grid[y][x];
      if (cellValue > 0) {
        const species = this.species[cellValue - 1];
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        this.ctx.fillRect(x * this.cellSize, y * this.cellSize + this.cellSize - 15, this.cellSize, 15);
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '10px Arial';
        this.ctx.fillText(species.emoji, x * this.cellSize + 4, y * this.cellSize + this.cellSize - 5);
      }
    }
  }

  nextTurn() {
    if (this.isPaused) return;
    
    this.turn++;
    this.score += 5; // Score for surviving each turn
    this.actionsRemaining = 10; // Increased from 5 to 10
    this.selectedTool = null;
    
    // Apply policy durations
    this.activePolicies = this.activePolicies.filter(policy => {
      if (policy.turnsLeft > 0) {
        policy.turnsLeft--;
        return true;
      } else if (policy.turnsLeft === -1) {
        return true; // Permanent policy
      }
      return false;
    });
    
    // Consume resources and simulate ecosystem
    this.simulateEcosystem();
    
    // Random event
    this.checkRandomEvent();
    
    // Update UI
    this.updateHUD();
    this.updateToolbar();
    this.render();
    
    // Check game over
    this.checkGameOver();
  }

  simulateEcosystem() {
    // 1. Consume resources
    this.consumeResources();
    
    // 2. Reproduction
    this.handleReproduction();
    
    // 3. Death (from starvation, etc.)
    this.handleDeath();
    
    // 4. Apply active policies
    this.applyActivePolicies();
    
    // 5. Update grid
    this.updateGrid();
  }

  consumeResources() {
    // Herbivores consume food
    const herbivores = this.species.filter(s => s.role === 'herbivore');
    let totalHerbivoreFood = herbivores.reduce((sum, s) => sum + s.count, 0);
    
    // Carnivores consume food (from herbivores)
    const carnivores = this.species.filter(s => s.role === 'carnivore');
    let totalCarnivoreFood = carnivores.reduce((sum, s) => sum + s.count, 0);
    
    // All species consume water
    const totalSpecies = this.species.reduce((sum, s) => sum + s.count, 0);
    
    // Check if hunting is allowed
    const noHunting = this.activePolicies.some(p => p.policy.type === 'no_hunting');
    
    // Calculate food consumption
    let foodConsumed = 0;
    
    if (!noHunting && carnivores.length > 0 && herbivores.length > 0) {
      // Carnivores eat herbivores - NOW WITH VISIBLE PREDATION
      let herbivoresList = [...herbivores];
      let carnivoresList = [...carnivores];
      const herbivoreCount = herbivoresList.reduce((sum, s) => sum + s.count, 0);
      const carnivoreDemand = totalCarnivoreFood * 0.2;
      const maxHunt = Math.min(herbivoreCount * 0.3, carnivoreDemand);
      
      // Distribute hunting across carnivores and herbivores
      let remainingHunt = maxHunt;
      
      while (remainingHunt > 0 && carnivoresList.length > 0 && herbivoresList.length > 0) {
        // Pick a random carnivore
        const carnivoreIndex = Math.floor(Math.random() * carnivoresList.length);
        const hunter = carnivoresList[carnivoreIndex];
        
        // Pick a random herbivore
        const herbivoreIndex = Math.floor(Math.random() * herbivoresList.length);
        const prey = herbivoresList[herbivoreIndex];
        
        if (prey.count > 0 && hunter.count > 0) {
          // Find a cell where prey exists
          let foundCell = false;
          for (let y = 0; y < this.height && !foundCell; y++) {
            for (let x = 0; x < this.width && !foundCell; x++) {
              if (this.grid[y][x] === this.species.indexOf(prey) + 1) {
                // Add predation animation
                this.predationAnimations.push({
                  x: x,
                  y: y,
                  hunter: hunter,
                  prey: prey,
                  frame: 0
                });
                
                prey.count--;
                remainingHunt--;
                foodConsumed++;
                this.score += 10; // Score for each predation
                this.addEventLog(`💥 ${hunter.name} ate ${prey.name} at (${x},${y})! +10pts`);
                foundCell = true;
              }
            }
          }
          
          if (!foundCell) {
            // No cell found, just do it randomly
            prey.count--;
            remainingHunt--;
            foodConsumed++;
            this.score += 10;
            this.addEventLog(`💥 ${hunter.name} ate ${prey.name}! +10pts`);
          }
        } else {
          // Remove empty species from arrays
          carnivoresList = carnivoresList.filter(c => c.count > 0);
          herbivoresList = herbivoresList.filter(h => h.count > 0);
        }
      }
    }
    
    // Herbivores eat plants (food resource)
    const foodConsumption = totalHerbivoreFood * 0.05; // Reduced from 0.1
    this.food = Math.max(0, this.food - foodConsumption);
    foodConsumed += foodConsumption;
    
    // Water consumption
    const waterConsumption = totalSpecies * 0.02; // Reduced from 0.05
    this.water = Math.max(0, this.water - waterConsumption);
    
    // Temperature effect on water
    if (this.temperature > 30) {
      this.water *= 0.95; // High temp = faster evaporation
    } else if (this.temperature < 10) {
      this.water *= 1.05; // Low temp = slower evaporation (condensation?)
    }
    
    // Light effect on food production
    const lightFactor = this.light / 100;
    const foodProduction = this.species.filter(s => s.role === 'producer').reduce((sum, s) => sum + s.count, 0) * 0.2 * lightFactor; // Increased from 0.1
    this.food = Math.min(this.food + foodProduction, this.resources.find(r => r.type === 'food')?.max || 100);
    
    // Add some randomness to light
    this.light = Math.max(0, Math.min(100, this.light + (Math.random() * 20 - 10)));
    
    // Temperature variation
    this.temperature = Math.max(-10, Math.min(50, this.temperature + (Math.random() * 10 - 5)));
    
    // Space consumption
    const totalPopulation = this.species.reduce((sum, s) => sum + s.count, 0);
    this.space = Math.max(0, this.resources.find(r => r.type === 'space')?.max || 200 - totalPopulation);
  }

  handleReproduction() {
    const reproductionFactor = this.reproductionRate * 2; // Double reproduction speed
    
    this.species.forEach(species => {
      if (species.count === 0) return;
      
      // Base reproduction rate
      let rate = 0.1 * reproductionFactor;
      
      // Modify based on resources
      if (species.role === 'producer') {
        rate *= (this.food / (this.resources.find(r => r.type === 'food')?.max || 100)) * (this.light / 100) * (this.water / (this.resources.find(r => r.type === 'water')?.max || 100));
      } else if (species.role === 'herbivore') {
        rate *= (this.food / (this.resources.find(r => r.type === 'food')?.max || 100)) * (this.water / (this.resources.find(r => r.type === 'water')?.max || 100));
      } else if (species.role === 'carnivore') {
        rate *= (this.food / (this.resources.find(r => r.type === 'food')?.max || 100)) * (this.water / (this.resources.find(r => r.type === 'water')?.max || 100)) * 0.5; // Carnivores reproduce slower
      } else if (species.role === 'omnivore') {
        rate *= (this.food / (this.resources.find(r => r.type === 'food')?.max || 100)) * (this.water / (this.resources.find(r => r.type === 'water')?.max || 100)) * 0.8;
      } else if (species.role === 'decomposer') {
        rate *= (this.food / (this.resources.find(r => r.type === 'food')?.max || 100)) * (this.water / (this.resources.find(r => r.type === 'water')?.max || 100)) * 1.2; // Decomposers reproduce faster
      }
      
      // Temperature effect
      if (this.temperature < 5 || this.temperature > 35) {
        rate *= 0.5; // Too cold or too hot = lower reproduction
      }
      
      // Calculate new individuals
      const newCount = Math.min(species.max, species.count + Math.floor(species.count * rate * 2));
      const growth = newCount - species.count;
      
      if (growth > 0) {
        species.count = newCount;
        this.score += growth * 5; // Score for each new individual
        this.addEventLog(`🐣 ${species.name}: +${growth} (${species.role}) +${growth * 5}pts`);
      }
    });
  }

  handleDeath() {
    this.species.forEach(species => {
      if (species.count === 0) return;
      
      // Death from starvation
      if (species.role === 'herbivore' && this.food < 20) {
        const deathRate = 0.2; // Reduced from 0.3
        const deaths = Math.min(species.count, Math.floor(species.count * deathRate * (1 - this.food / 20)));
        species.count -= deaths;
        if (deaths > 0) this.addEventLog(`☠️ ${species.name} (${species.role}): -${deaths} (no food: ${Math.round(this.food)})`);
      } else if (species.role === 'carnivore' && this.food < 30) {
        const deathRate = 0.15; // Reduced from 0.2
        const deaths = Math.min(species.count, Math.floor(species.count * deathRate * (1 - this.food / 30)));
        species.count -= deaths;
        if (deaths > 0) this.addEventLog(`☠️ ${species.name} (${species.role}): -${deaths} (no prey)`);
      }
      
      // Death from thirst
      if (this.water < 15) {
        const deathRate = 0.1;
        const deaths = Math.min(species.count, Math.floor(species.count * deathRate * (1 - this.water / 15)));
        species.count -= deaths;
        if (deaths > 0) this.addEventLog(`☠️ ${species.name}: -${deaths} (thirst: ${Math.round(this.water)})`);
      }
      
      // Death from temperature
      if (this.temperature > 35 || this.temperature < 0) {
        const deathRate = 0.15;
        const deaths = Math.min(species.count, Math.floor(species.count * deathRate));
        species.count -= deaths;
        if (deaths > 0) this.addEventLog(`☠️ ${species.name}: -${deaths} (temp: ${Math.round(this.temperature)}°C)`);
      }
      
      // Random death (old age, etc.)
      if (Math.random() < 0.02) { // Reduced from 0.05
        const deaths = Math.min(species.count, 1);
        species.count -= deaths;
        if (deaths > 0) this.addEventLog(`☠️ ${species.name}: -${deaths} (old age)`);
      }
    });
    
    // Decomposers: convert deaths to food
    const totalDeaths = this.species.reduce((sum, s) => sum + (s.max - s.count), 0);
    if (totalDeaths > 0) {
      const decomposers = this.species.filter(s => s.role === 'decomposer');
      const decomposerCount = decomposers.reduce((sum, s) => sum + s.count, 0);
      if (decomposerCount > 0) {
        this.food = Math.min(this.food + totalDeaths * 0.5, this.resources.find(r => r.type === 'food')?.max || 100);
      }
    }
  }

  applyActivePolicies() {
    this.activePolicies.forEach(ap => {
      const policy = ap.policy;
      
      switch (policy.type) {
        case 'water_rationing':
          // Already handled in consumeResources
          break;
        case 'cull':
          // Apply cull when activated
          break;
        case 'shade':
          this.temperature = Math.max(10, this.temperature - 5);
          break;
        case 'rain_dance':
          this.water = Math.min(this.water + 20, this.resources.find(r => r.type === 'water')?.max || 100);
          break;
        case 'energy_boost':
          // For lab/sci-fi
          break;
        default:
          // Generic policy effect
          break;
      }
    });
  }

  updateGrid() {
    // Clear grid
    this.grid = Array(this.height).fill(0).map(() => Array(this.width).fill(0));
    
    // Place species randomly
    const allSpecies: { x: number; y: number; species: Species }[] = [];
    
    this.species.forEach(species => {
      for (let i = 0; i < species.count; i++) {
        allSpecies.push({
          x: Math.floor(Math.random() * this.width),
          y: Math.floor(Math.random() * this.height),
          species: species
        });
      }
    });
    
    // Place on grid (avoid overlaps if possible)
    allSpecies.forEach(item => {
      let placed = false;
      let attempts = 0;
      
      while (!placed && attempts < 10) {
        const x = item.x + Math.floor(Math.random() * 3) - 1;
        const y = item.y + Math.floor(Math.random() * 3) - 1;
        
        if (x >= 0 && x < this.width && y >= 0 && y < this.height && this.grid[y][x] === 0) {
          this.grid[y][x] = this.species.indexOf(item.species) + 1;
          placed = true;
        }
        attempts++;
      }
      
      // If can't place, just put it somewhere
      if (!placed) {
        let x = Math.floor(Math.random() * this.width);
        let y = Math.floor(Math.random() * this.height);
        this.grid[y][x] = this.species.indexOf(item.species) + 1;
      }
    });
  }

  checkRandomEvent() {
    // Roll for each event
    const event = EVENTS.find(e => Math.random() < e.probability);
    if (event) {
      event.effect(this);
      
      // If event has duration, add it to active effects
      if (event.duration > 0) {
        // Will be handled in next turns
      }
    }
  }

  checkGameOver() {
    const totalPopulation = this.species.reduce((sum, s) => sum + s.count, 0);
    if (totalPopulation === 0) {
      this.isRunning = false;
      this.addEventLog('💀 GAME OVER: All species extinct!');
      this.showGameOver();
    }
    
    // Victory condition
    if (this.turn >= 30 && totalPopulation >= 15) {
      this.isRunning = false;
      this.score += 1000; // Bonus for victory
      this.addEventLog(`🏆 VICTORY: Balanced ecosystem for ${this.turn} turns! Score: ${this.score}`);
      this.showVictory();
    }
  }

  showGameOver() {
    const modal = document.getElementById('modal');
    const modalBody = document.getElementById('modal-body');
    
    if (modal && modalBody) {
      modalBody.innerHTML = `
        <h2>Game Over</h2>
        <p>All species have gone extinct.</p>
        <p>Turns survived: ${this.turn}</p>
        <p>Final Score: ${this.score}</p>
        <button onclick="location.reload()" class="btn">Try Again</button>
      `;
      modal.classList.remove('hidden');
    }
  }
  
  showVictory() {
    const modal = document.getElementById('modal');
    const modalBody = document.getElementById('modal-body');
    
    if (modal && modalBody) {
      modalBody.innerHTML = `
        <h2>🏆 VICTORY!</h2>
        <p>You successfully balanced the ecosystem!</p>
        <p>Turns: ${this.turn}</p>
        <p>Final Score: ${this.score}</p>
        <button onclick="location.reload()" class="btn">Play Again</button>
      `;
      modal.classList.remove('hidden');
    }
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    const pauseMenu = document.getElementById('pause-menu');
    
    if (this.isPaused) {
      pauseMenu?.classList.remove('hidden');
      if (this.animationFrameId) {
        cancelAnimationFrame(this.animationFrameId);
      }
    } else {
      pauseMenu?.classList.add('hidden');
      this.start();
    }
  }

  quitGame() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    
    const menu = document.getElementById('menu');
    const gameContainer = document.getElementById('game-container');
    
    if (menu && gameContainer) {
      menu.classList.remove('hidden');
      gameContainer.classList.add('hidden');
    }
    
    // Reset game
    this.isRunning = false;
    this.isPaused = false;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.gameLoop();
  }

  gameLoop() {
    if (!this.isRunning || this.isPaused) return;
    
    this.render();
    this.animationFrameId = requestAnimationFrame(() => this.gameLoop());
  }

  render() {
    // Clear canvas
    this.ctx.fillStyle = '#e8f5e8';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    
    // Draw grid
    this.ctx.strokeStyle = '#2c3e50';
    this.ctx.lineWidth = 0.5;
    for (let y = 0; y <= this.height; y++) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y * this.cellSize);
      this.ctx.lineTo(this.width * this.cellSize, y * this.cellSize);
      this.ctx.stroke();
    }
    for (let x = 0; x <= this.width; x++) {
      this.ctx.beginPath();
      this.ctx.moveTo(x * this.cellSize, 0);
      this.ctx.lineTo(x * this.cellSize, this.height * this.cellSize);
      this.ctx.stroke();
    }
    
    // Draw cells
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const cellValue = this.grid[y][x];
        if (cellValue > 0) {
          const species = this.species[cellValue - 1];
          
          // Draw species
          this.ctx.fillStyle = species.color;
          this.ctx.fillRect(x * this.cellSize, y * this.cellSize, this.cellSize, this.cellSize);
          
          // Draw emoji
          this.ctx.font = `${this.cellSize * 0.7}px Arial`;
          this.ctx.textAlign = 'center';
          this.ctx.textBaseline = 'middle';
          this.ctx.fillText(species.emoji, x * this.cellSize + this.cellSize / 2, y * this.cellSize + this.cellSize / 2);
        }
      }
    }
    
    // Draw predation animations
    this.predationAnimations.forEach((anim, index) => {
      const size = this.cellSize;
      const x = anim.x * size;
      const y = anim.y * size;
      
      // Blood splatter effect
      if (anim.frame < 10) {
        this.ctx.fillStyle = 'rgba(255, 0, 0, 0.5)';
        this.ctx.beginPath();
        this.ctx.arc(x + size/2, y + size/2, size * 0.3, 0, Math.PI * 2);
        this.ctx.fill();
      }
      
      // Attack lines
      if (anim.frame < 5) {
        this.ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.moveTo(x + size/4, y + size/4);
        this.ctx.lineTo(x + size*0.75, y + size*0.75);
        this.ctx.stroke();
        this.ctx.beginPath();
        this.ctx.moveTo(x + size*0.75, y + size/4);
        this.ctx.lineTo(x + size/4, y + size*0.75);
        this.ctx.stroke();
      }
      
      // Bite mark
      if (anim.frame < 15) {
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.ctx.font = `${size * 0.5}px Arial`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText('⚡', x + size/2, y + size/2);
      }
      
      // Increment frame
      anim.frame++;
      
      // Remove completed animations
      if (anim.frame >= 20) {
        this.predationAnimations.splice(index, 1);
      }
    });
    
    // Draw selected tool preview
    if (this.selectedTool) {
      const x = Math.floor(this.canvas.width / this.cellSize / 2);
      const y = Math.floor(this.canvas.height / this.cellSize / 2);
      
      if (this.selectedTool.type === 'species') {
        const species = this.selectedTool.data as Species;
        this.ctx.fillStyle = 'rgba(46, 139, 87, 0.3)';
        this.ctx.fillRect(x * this.cellSize, y * this.cellSize, this.cellSize, this.cellSize);
        this.ctx.fillStyle = species.color;
        this.ctx.fillRect(x * this.cellSize, y * this.cellSize, this.cellSize, this.cellSize);
        this.ctx.font = `${this.cellSize * 0.7}px Arial`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(species.emoji, x * this.cellSize + this.cellSize / 2, y * this.cellSize + this.cellSize / 2);
      }
    }
  }

  updateHUD() {
    if (this.hudElements.foodBar && this.hudElements.foodValue) {
      const foodPercent = (this.food / (this.resources.find(r => r.type === 'food')?.max || 100)) * 100;
      this.hudElements.foodBar.style.width = `${foodPercent}%`;
      this.hudElements.foodValue.textContent = `${Math.round(this.food)}`;
    }
    
    if (this.hudElements.waterBar && this.hudElements.waterValue) {
      const waterPercent = (this.water / (this.resources.find(r => r.type === 'water')?.max || 100)) * 100;
      this.hudElements.waterBar.style.width = `${waterPercent}%`;
      this.hudElements.waterValue.textContent = `${Math.round(this.water)}`;
    }
    
    if (this.hudElements.tempBar && this.hudElements.tempValue) {
      const tempPercent = ((this.temperature + 10) / 60) * 100; // -10 to 50 -> 0 to 60 -> 0 to 100%
      this.hudElements.tempBar.style.width = `${tempPercent}%`;
      this.hudElements.tempValue.textContent = `${Math.round(this.temperature)}°C`;
    }
    
    if (this.hudElements.turnCounter) {
      this.hudElements.turnCounter.textContent = `Tour: ${this.turn}`;
    }
    
    if (this.hudElements.actionsRemaining) {
      this.hudElements.actionsRemaining.textContent = `Actions: ${this.actionsRemaining}`;
    }
    
    if (this.hudElements.scoreCounter) {
      this.hudElements.scoreCounter.textContent = `Score: ${this.score}`;
    }
  }

  updateToolbar() {
    if (this.hudElements.speciesGrid) {
      this.hudElements.speciesGrid.innerHTML = '';
      this.species.forEach(species => {
        const btn = document.createElement('button');
        btn.className = 'species-btn';
        btn.innerHTML = `
          <span class="emoji">${species.emoji}</span>
          <span class="name">${species.name}</span>
          <span class="count">${species.count}/${species.max}</span>
        `;
        btn.addEventListener('click', () => {
          this.selectTool('species', species);
        });
        this.hudElements.speciesGrid?.appendChild(btn);
      });
    }
    
    if (this.hudElements.resourceGrid) {
      this.hudElements.resourceGrid.innerHTML = '';
      this.resources.forEach(resource => {
        const btn = document.createElement('button');
        btn.className = 'resource-btn';
        btn.innerHTML = `
          <span class="emoji">${resource.emoji}</span>
          <span class="name">${resource.name}</span>
        `;
        btn.addEventListener('click', () => {
          this.selectTool('resource', resource);
        });
        this.hudElements.resourceGrid?.appendChild(btn);
      });
    }
  }

  addEventLog(message: string) {
    this.eventLogs.push(message);
    if (this.eventLogs.length > 20) {
      this.eventLogs.shift();
    }
    
    if (this.hudElements.eventLog) {
      this.hudElements.eventLog.innerHTML = this.eventLogs.map(log => `<div class="log-entry">${log}</div>`).join('');
      this.hudElements.eventLog.scrollTop = this.hudElements.eventLog.scrollHeight;
    }
  }

  getSaveData() {
    return {
      turn: this.turn,
      actionsRemaining: this.actionsRemaining,
      food: this.food,
      water: this.water,
      space: this.space,
      temperature: this.temperature,
      light: this.light,
      species: this.species.map(s => ({ type: s.type, count: s.count })),
      activePolicies: this.activePolicies.map(ap => ({ type: ap.policy.type, turnsLeft: ap.turnsLeft })),
      grid: this.grid,
      ecosystem: this.ecosystem.name
    };
  }
}
