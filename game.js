const HEX_SIZE = 40;
const GRID_RADIUS = 2; // छोटा grid, 19 hexes केवल!
const TILE_COLORS = [ "#f7f704ff", "#913be2ff", "#4040d5ff", "#c52751ff", "#fe0000ff", "#1be929ff" ];
const ICON_EMOJI = "🐝";  // अपने हिसाब से emoji/icon बदल सकते हैं!
const grid = generateGrid(GRID_RADIUS);

let tiles = {}; // key: "q,r" => { colorIndex, height, animating }
let score = 0;
function getRandomColors(num) {
  let arr = [];
  while (arr.length < num) {
    let idx = Math.floor(Math.random() * TILE_COLORS.length);
    if (!arr.includes(idx)) arr.push(idx);
  }
  return arr;
}
let paletteColors = getRandomColors(3);
let selectedIndex = 0;

function generateGrid(radius) {
  const coords = [];
  for (let q = -radius; q <= radius; q++) {
    const r1 = Math.max(-radius, -q - radius);
    const r2 = Math.min(radius, -q + radius);
    for (let r = r1; r <= r2; r++) {
      coords.push({ q, r });
    }
  }
  return coords;
}
function hexToPixel(q, r, size) {
  const x = size * Math.sqrt(3) * (q + r / 2);
  const y = size * 1.5 * r;
  return { x, y };
}
function findGridOffset(grid, size, svgWidth, svgHeight) {
  const points = grid.map(({q, r}) => hexToPixel(q, r, size));
  const minX = Math.min(...points.map(p => p.x));
  const maxX = Math.max(...points.map(p => p.x));
  const minY = Math.min(...points.map(p => p.y));
  const maxY = Math.max(...points.map(p => p.y));
  return {
    x: (svgWidth - (maxX - minX)) / 2 - minX,
    y: (svgHeight - (maxY - minY)) / 2 - minY
  };
}
function neighbors(q, r) {
  return [
    [q + 1, r], [q - 1, r], [q, r + 1], [q, r - 1], [q + 1, r - 1], [q - 1, r + 1]
  ];
}
// === RENDERING ===
function renderPalette() {
  const paletteDiv = document.getElementById("palette");
  paletteDiv.innerHTML = "";
  paletteColors.forEach((colorIdx, i) => {
    const btn = document.createElement("button");
    btn.className = "palette-btn" + (selectedIndex === i ? " selected" : "");
    btn.style.backgroundColor = TILE_COLORS[colorIdx];
    btn.innerHTML = `<span style='font-size:1.6em'>${ICON_EMOJI}</span>`; // नंबर और 'i+1' हटा दें
    btn.onclick = () => {
      selectedIndex = i;
      renderPalette();
    };
    paletteDiv.appendChild(btn);
  });
}

function renderScore() {
  document.getElementById("score").textContent = `Score: ${score}`;
}
function renderGrid() {
  const svg = document.getElementById("hex-grid");
  const svgWidth = 600, svgHeight = 430;
  svg.setAttribute("width", svgWidth);
  svg.setAttribute("height", svgHeight);
  svg.innerHTML = "";
  const offset = findGridOffset(grid, HEX_SIZE, svgWidth, svgHeight);

  grid.forEach(({q, r}) => {
    const k = `${q},${r}`;
    const {x, y} = hexToPixel(q, r, HEX_SIZE);

    // Hexagon points:
    let pts = [];
    for (let i = 0; i < 6; i++) {
      const angle = Math.PI / 180 * (60 * i - 30);
      pts.push([
        x + HEX_SIZE * Math.cos(angle) + offset.x,
        y + HEX_SIZE * Math.sin(angle) + offset.y
      ]);
    }
    // --- Tile
    const tile = tiles[k];
    const polygon = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    polygon.setAttribute("points", pts.map(p => p.join(",")).join(" "));
    polygon.setAttribute("class", "hex-tile" + (tile && tile.animating ? " merging" : ""));
    polygon.style.fill = tile ? TILE_COLORS[tile.colorIndex] : "#303031";
    polygon.onclick = () => tryPlaceTile(q, r);

    svg.appendChild(polygon);

    // --- Icon (emoji/golden/logo)
    if (tile) {
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "text");
      icon.setAttribute("x", (x + offset.x));
      icon.setAttribute("y", (y + offset.y + 8));
      icon.classList.add("hex-icon");
      icon.textContent = ICON_EMOJI;
      svg.appendChild(icon);

      
    }
  });
}
// === GAMEPLAY LOGIC ===
function tryPlaceTile(q, r) {
  const k = `${q},${r}`;
  if (tiles[k]) return;
  const colorIdx = paletteColors[selectedIndex];
  tiles[k] = { colorIndex: colorIdx, height: 1, animating: false };

  const group = [k], queue = [k];
  while (queue.length > 0) {
    const curr = queue.pop();
    const [cq, cr] = curr.split(',').map(Number);
    neighbors(cq, cr).forEach(([nq, nr]) => {
      const nk = `${nq},${nr}`;
      if (
        tiles[nk] &&
        tiles[nk].colorIndex === colorIdx &&
        !group.includes(nk)
      ) {
        group.push(nk);
        queue.push(nk);
      }
    });
  }

  const updatePaletteAndScore = () => {
    // ==== Palette logic only if game not over
    if (!isGameOver()) {
      let newColor;
      do { newColor = Math.floor(Math.random() * TILE_COLORS.length); }
      while (paletteColors.includes(newColor));
      paletteColors[selectedIndex] = newColor;
      renderScore();
      renderPalette();
    }
  };

  if (group.length >= 3) {
    let mainK = k;
    let newHeight = group.reduce((h, ki) => Math.max(h, tiles[ki]?.height || 1), 1) + 1;
    group.forEach(ki => { if (ki !== mainK) delete tiles[ki]; });
    tiles[mainK].height = newHeight;
    tiles[mainK].animating = true;
    score += group.length * 10;
    renderScore();
    renderGrid();
    setTimeout(() => {
      tiles[mainK].animating = false;
      renderGrid();
      if (isGameOver()) {
        document.getElementById("finalScore").textContent = score;
        document.getElementById("gameover-screen").classList.add("show");
      } else {
        updatePaletteAndScore();
      }
    }, 440);

  } else {
    renderGrid();
    if (isGameOver()) {
      document.getElementById("finalScore").textContent = score;
      document.getElementById("gameover-screen").classList.add("show");
    } else {
      updatePaletteAndScore();
    }
  }
}


function isGameOver() {
  return grid.every(({q, r}) => tiles[`${q},${r}`]);
}


function restartGame() {
  tiles = {};
  score = 0;
  paletteColors = getRandomColors(3);
  selectedIndex = 0;
  document.getElementById("gameover-screen").classList.remove("show");
  renderPalette();
  renderGrid();
  renderScore();
}



// === INITIALIZE ===
renderPalette();
renderGrid();
renderScore();
