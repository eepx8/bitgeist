// p5.js Advanced Dither Lab

let state = "start";
let img, ditheredImg;
let fileInput, uploadButton;
let sliders = {};
let selectedAlgoName = "Threshold";
let algoButtons = {};
let palettes;
let selectedPaletteName = "Black & White";
let paletteButtons = {};
let darkBG = "#121212";
let textColor = "#e0e0e0";
let paletteGroupEl, algoGroupEl;
const paletteLabelY = 440;
let sidebarWidth = 240;
const MAX_IMG_SIZE = 512;
let pixelBuffer = null;
let lastPixelBufferW = 0;
let lastPixelBufferH = 0;
let saveButton = null;

// intro animation
let startEnterMs = 0;
let fadeAlpha = 0;
let footerLink;
let noiseImg = null;

// history stacks
let historyStack = [];
let redoStack = [];
let historyCooldown = 0;

function uiX(){ return width - sidebarWidth; }

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textAlign(CENTER, CENTER);
  textFont("Bytesized");
  generateNoise();

  // File input hidden
  fileInput = createFileInput(handleFile);
  fileInput.hide();

  // Upload button on start screen
  uploadButton = createButton("UPLOAD");
  uploadButton.addClass("btn btn-outline");
  uploadButton.position(width / 2, height / 2 + 40);
  uploadButton.style("transform", "translate(-50%, 0px)");
  uploadButton.mousePressed(() => fileInput.elt.click());

  // Footer link
  footerLink = createA("https://px8.fi", "MADE WITH \u2665 BY PX8", "_blank");
  footerLink.addClass("footer-link");
}

function draw() {
  background(darkBG);

  if (state === "start") {
    if (startEnterMs === 0) startEnterMs = millis();
    if (footerLink) footerLink.show();
    // noisy pixel background
    if (noiseImg) {
      updateNoise();
      image(noiseImg, 0, 0, width, height);
    }
    drawStartScreen();
  } else if (state === "editor") {
    startEnterMs = 0;
    if (footerLink) footerLink.hide();
    drawEditor();
  }

  // overlay fade transition
  if (fadeAlpha > 0) {
    push();
    noStroke();
    fill(0, 0, 0, fadeAlpha);
    rect(0, 0, width, height);
    pop();
    fadeAlpha = max(0, fadeAlpha - 24);
  }
}

function drawStartScreen() {
  // delays
  const tTitle = constrain((millis() - startEnterMs - 1000) / 900, 0, 1);
  const tBtn = constrain((millis() - startEnterMs - 1300) / 900, 0, 1);
  // easeOutCubic for each
  const eTitle = 1 - pow(1 - tTitle, 3);
  const eBtn = 1 - pow(1 - tBtn, 3);
  // title
  push();
  const yOff = (1 - eTitle) * 30;
  const alpha = eTitle * 255;
  fill(red(textColor), green(textColor), blue(textColor), alpha);
  textSize(144);
  text("bitGEIST", width / 2, height / 2 - 50 + yOff);
  pop();
  // upload button fade/slide
  if (uploadButton) {
    uploadButton.style("opacity", str(eBtn));
    uploadButton.style("transform", "translate(-50%," + ((1 - eBtn) * 16) + "px)");
  }
}

function handleFile(file) {
  if (file.type === "image") {
    img = loadImage(file.data, () => {
      // crop to square
      let side = min(img.width, img.height);
      img = img.get((img.width - side) / 2, (img.height - side) / 2, side, side);
      img.resize(MAX_IMG_SIZE, MAX_IMG_SIZE);
      setupEditor();
      state = "editor";
      fadeAlpha = 255;
      uploadButton.hide();
    });
  }
}

function setupEditor() {
  removeElements();
  createSliders();
  createSelectors();
  // hook slider changes to history and capture initial state
  const keys = ["pixelSize","posterize","shadows","midtones","highlights","luminance"];
  for (let k of keys) {
    if (sliders[k] && sliders[k].input) {
      sliders[k].input(scheduleHistoryPush);
    }
  }
  pushHistory();
}

function createSliders() {
  // Pixel size slider
  sliders.pixelSize = createSlider(1, 30, 1, 1);
  sliders.pixelSize.position(uiX(), 100);
  sliders.pixelSize.style("width", "150px");
  sliders.pixelSize.addClass("slider");

  // Posterize slider
  sliders.posterize = createSlider(2, 16, 8, 1);
  sliders.posterize.position(uiX(), 160);
  sliders.posterize.style("width", "150px");
  sliders.posterize.addClass("slider");

  // Tone controls
  sliders.shadows = createSlider(-100, 100, 0, 1);
  sliders.shadows.position(uiX(), 220);
  sliders.shadows.style("width", "150px");
  sliders.shadows.addClass("slider");

  sliders.midtones = createSlider(-100, 100, 0, 1);
  sliders.midtones.position(uiX(), 280);
  sliders.midtones.style("width", "150px");
  sliders.midtones.addClass("slider");

  sliders.highlights = createSlider(-100, 100, 0, 1);
  sliders.highlights.position(uiX(), 340);
  sliders.highlights.style("width", "150px");
  sliders.highlights.addClass("slider");

  sliders.luminance = createSlider(-100, 100, 0, 1);
  sliders.luminance.position(uiX(), 400);
  sliders.luminance.style("width", "150px");
  sliders.luminance.addClass("slider");
}

function createSelectors() {
  // Palette options
  palettes = {
    "Black & White": [[0,0,0], [255,255,255]],
    "Grayscale 4": [[0,0,0],[85,85,85],[170,170,170],[255,255,255]],
    "GameBoy": [[15,56,15],[48,98,48],[139,172,15],[155,188,15]],
    "CGA": [[0,0,0],[170,0,170],[0,170,170],[255,255,255]],
    "NES": [[84,84,84],[0,30,116],[8,16,144],[48,0,136],[68,0,100],[92,0,48],[84,4,0],[60,24,0],[32,42,0],[8,58,0],[0,64,0],[0,60,0],[0,50,60],[0,0,0],[0,0,0],[0,0,0]],
    "C64": [[0,0,0],[255,255,255],[136,0,0],[170,255,238],[204,68,204],[0,204,85],[0,0,170],[238,238,119],[221,136,85],[102,68,0],[255,119,119],[51,51,51],[119,119,119],[170,255,102],[0,136,255],[187,187,187]],
    "Pico-8": [[0,0,0],[29,43,83],[126,37,83],[0,135,81],[171,82,54],[95,87,79],[194,195,199],[255,241,232],[255,0,77],[255,163,0],[255,236,39],[0,228,54],[41,173,255],[131,118,156],[255,119,168],[255,204,170]]
  };

  // Palette buttons with swatches
  const paletteGroup = createDiv();
  paletteGroup.position(uiX(), paletteLabelY + 12);
  paletteGroup.addClass("palette-group");
  paletteButtons = {};
  let firstKey = null;
  for (let name in palettes) {
    if (!firstKey) firstKey = name;
    const btn = createButton(swatchHTML(palettes[name], name));
    btn.addClass("btn btn-palette");
    btn.attribute("title", name);
    btn.mousePressed(() => selectPalette(name));
    btn.parent(paletteGroup);
    paletteButtons[name] = btn;
  }
  selectedPaletteName = firstKey || selectedPaletteName;
  selectPalette(selectedPaletteName);
  paletteGroupEl = paletteGroup;

  // Algorithm buttons
  const algoGroup = createDiv();
  // temporary position; will be updated dynamically in draw
  algoGroup.position(uiX(), paletteLabelY + 200);
  algoGroup.addClass("palette-group");
  const algos = ["Threshold","Floyd-Steinberg","Atkinson","Bayer"];
  algoButtons = {};
  for (let name of algos){
    const btn = createButton(name);
    btn.addClass("btn btn-toggle");
    btn.mousePressed(() => selectAlgo(name));
    btn.parent(algoGroup);
    algoButtons[name] = btn;
  }
  selectAlgo(selectedAlgoName);
  algoGroupEl = algoGroup;

  // SAVE button (hot pink)
  saveButton = createButton("SAVE");
  saveButton.addClass("btn btn-primary");
  saveButton.mousePressed(() => {
    if (ditheredImg) {
      // trigger download; browsers save to default location
      save(ditheredImg, "bitgeist.png");
    }
  });
  saveButton.style("text-align", "center");
}

function drawEditor() {
  if (!img) return;

  let side = min(width - 250, height - 50);
  ditheredImg = createImage(img.width, img.height);
  ditheredImg.copy(img, 0, 0, img.width, img.height, 0, 0, img.width, img.height);
  ditheredImg.loadPixels();

  let palette = palettes[selectedPaletteName];
  let algo = selectedAlgoName;
  let pixelSize = sliders.pixelSize.value();
  let levels = sliders.posterize.value();

  // apply tone mapping
  toneMap(ditheredImg, sliders);

  // run dithering
  if (algo === "Threshold") thresholdDither(ditheredImg, palette, levels);
  else if (algo === "Floyd-Steinberg") floydSteinbergDither(ditheredImg, palette, levels);
  else if (algo === "Atkinson") atkinsonDither(ditheredImg, palette, levels);
  else if (algo === "Bayer") bayerDither(ditheredImg, palette, levels);

  ditheredImg.updatePixels();

  // Pixel size effect (chunky blocks)
  noSmooth();
  if (pixelSize > 1) {
    let w = max(1, floor(ditheredImg.width / pixelSize));
    let h = max(1, floor(ditheredImg.height / pixelSize));
    if (!pixelBuffer || w !== lastPixelBufferW || h !== lastPixelBufferH) {
      pixelBuffer = createImage(w, h);
      lastPixelBufferW = w;
      lastPixelBufferH = h;
    }
    pixelBuffer.copy(ditheredImg, 0, 0, ditheredImg.width, ditheredImg.height, 0, 0, w, h);
    drawingContext.imageSmoothingEnabled = false;
    image(pixelBuffer, 20, 20, side, side);
  } else {
    image(ditheredImg, 20, 20, side, side);
  }

  // editor control buttons (reset, undo, redo)
  drawEditorControls(20, 20);

  // UI labels
  fill(textColor);
  noStroke();
  textAlign(LEFT, CENTER);
  textSize(18);
  text("PIXEL SIZE: " + pixelSize, uiX(), 90);
  text("POSTERIZE: " + levels, uiX(), 150);
  text("SHADOWS: " + sliders.shadows.value(), uiX(), 210);
  text("MIDTONES: " + sliders.midtones.value(), uiX(), 270);
  text("HIGHLIGHTS: " + sliders.highlights.value(), uiX(), 330);
  text("LUMINANCE: " + sliders.luminance.value(), uiX(), 390);
  // palette label and group
  text("PALETTE:", uiX(), paletteLabelY);
  if (paletteGroupEl) {
    const pgH = paletteGroupEl.elt.getBoundingClientRect().height || 0;
    const algLabelY = paletteLabelY + 24 + pgH + 24;
    text("ALGORITHM:", uiX(), algLabelY);
    if (algoGroupEl) {
      algoGroupEl.position(uiX(), algLabelY + 24);
    }
    // position SAVE button below algorithm group
    if (saveButton && algoGroupEl) {
      const agH = algoGroupEl.elt.getBoundingClientRect().height || 0;
      saveButton.position(uiX(), algLabelY + 24 + agH + 24);
      saveButton.style("width", "180px");
    }
  }
}

function windowResized(){
  resizeCanvas(windowWidth, windowHeight);
  // reposition sliders based on new width
  sliders.pixelSize.position(uiX(), 100);
  sliders.posterize.position(uiX(), 160);
  sliders.shadows.position(uiX(), 220);
  sliders.midtones.position(uiX(), 280);
  sliders.highlights.position(uiX(), 340);
  sliders.luminance.position(uiX(), 400);
  // groups will be positioned in draw based on measured heights
  if (paletteGroupEl) paletteGroupEl.position(uiX(), paletteLabelY + 12);
}
function toneMap(img, sliders) {
  let sh = sliders.shadows.value();
  let mid = sliders.midtones.value();
  let hi = sliders.highlights.value();
  let lum = sliders.luminance.value();

  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      let i = (y * img.width + x) * 4;
      let r = img.pixels[i];
      let g = img.pixels[i+1];
      let b = img.pixels[i+2];
      let l = (r+g+b)/3;

      // adjust based on tonal regions
      if (l < 85) l += sh;
      else if (l < 170) l += mid;
      else l += hi;
      l += lum;

      l = constrain(l,0,255);
      img.pixels[i] = img.pixels[i+1] = img.pixels[i+2] = l;
    }
  }
}

function thresholdDither(img, palette, levels) {
  for (let y=0;y<img.height;y++){
    for (let x=0;x<img.width;x++){
      let i=(y*img.width+x)*4;
      let avg=(img.pixels[i]+img.pixels[i+1]+img.pixels[i+2])/3;
      avg=floor(avg/(256/levels))*(256/levels);
      let col=findNearestColor([avg,avg,avg],palette);
      img.pixels[i]=col[0]; img.pixels[i+1]=col[1]; img.pixels[i+2]=col[2];
    }
  }
}

function floydSteinbergDither(img,palette,levels){
  for(let y=0;y<img.height;y++){
    for(let x=0;x<img.width;x++){
      let i=(y*img.width+x)*4;
      let oldPixel=[img.pixels[i],img.pixels[i+1],img.pixels[i+2]];
      oldPixel=oldPixel.map(c=>floor(c/(256/levels))*(256/levels));
      let newPixel=findNearestColor(oldPixel,palette);
      img.pixels[i]=newPixel[0]; img.pixels[i+1]=newPixel[1]; img.pixels[i+2]=newPixel[2];
      let err=[oldPixel[0]-newPixel[0],oldPixel[1]-newPixel[1],oldPixel[2]-newPixel[2]];
      distributeError(img,x+1,y,err,7/16);
      distributeError(img,x-1,y+1,err,3/16);
      distributeError(img,x,y+1,err,5/16);
      distributeError(img,x+1,y+1,err,1/16);
    }
  }
}

function atkinsonDither(img,palette,levels){
  for(let y=0;y<img.height;y++){
    for(let x=0;x<img.width;x++){
      let i=(y*img.width+x)*4;
      let oldPixel=[img.pixels[i],img.pixels[i+1],img.pixels[i+2]];
      oldPixel=oldPixel.map(c=>floor(c/(256/levels))*(256/levels));
      let newPixel=findNearestColor(oldPixel,palette);
      img.pixels[i]=newPixel[0]; img.pixels[i+1]=newPixel[1]; img.pixels[i+2]=newPixel[2];
      let err=[oldPixel[0]-newPixel[0],oldPixel[1]-newPixel[1],oldPixel[2]-newPixel[2]];
      distributeError(img,x+1,y,err,1/8);
      distributeError(img,x+2,y,err,1/8);
      distributeError(img,x-1,y+1,err,1/8);
      distributeError(img,x,y+1,err,1/8);
      distributeError(img,x+1,y+1,err,1/8);
      distributeError(img,x,y+2,err,1/8);
    }
  }
}

function bayerDither(img,palette,levels){
  let matrix=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
  let n=4;
  for(let y=0;y<img.height;y++){
    for(let x=0;x<img.width;x++){
      let i=(y*img.width+x)*4;
      let avg=(img.pixels[i]+img.pixels[i+1]+img.pixels[i+2])/3;
      avg=floor(avg/(256/levels))*(256/levels);
      let threshold=(matrix[y%n][x%n]/16)*255;
      let val=avg<threshold?0:255;
      let col=findNearestColor([val,val,val],palette);
      img.pixels[i]=col[0]; img.pixels[i+1]=col[1]; img.pixels[i+2]=col[2];
    }
  }
}

function distributeError(img,x,y,err,factor){
  if(x<0||x>=img.width||y<0||y>=img.height) return;
  let i=(y*img.width+x)*4;
  img.pixels[i]+=err[0]*factor;
  img.pixels[i+1]+=err[1]*factor;
  img.pixels[i+2]+=err[2]*factor;
}

function findNearestColor(pixel,palette){
  let nearest=palette[0];
  let minDist=1e9;
  for(let c of palette){
    let d=distSq(pixel,c);
    if(d<minDist){minDist=d; nearest=c;}
  }
  return nearest;
}

function distSq(a,b){
  return (a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
}

function keyPressed(){
  if(keyCode===ESCAPE){
    state="start";
    removeElements();
    uploadButton=createButton("Upload Image");
    uploadButton.addClass("btn btn-outline");
    uploadButton.position(width/2,height/2+40);
    uploadButton.style("transform","translate(-50%, 0px)");
    uploadButton.mousePressed(()=>fileInput.elt.click());
  }
  if(key==="s"||key==="S"){
    if(ditheredImg) save(ditheredImg,"dithered.png");
  }
}

function selectPalette(name){
  selectedPaletteName = name;
  for (let n in paletteButtons){
    if (n === name) paletteButtons[n].addClass("active");
    else paletteButtons[n].removeClass("active");
  }
}

function selectAlgo(name){
  selectedAlgoName = name;
  for (let n in algoButtons){
    if (n === name) algoButtons[n].addClass("active");
    else algoButtons[n].removeClass("active");
  }
}

function swatchHTML(cols, label){
  // build small swatch row + label
  const sw = cols.slice(0, 6).map(c => {
    const rgb = `rgb(${c[0]},${c[1]},${c[2]})`;
    return `<span class="swatch" style="background:${rgb}"></span>`;
  }).join("");
  return `<span class="swatches">${sw}</span><span class="palette-label">${label}</span>`;
}

// noise background
function generateNoise(){
  noiseImg = createImage(256, 256);
  noiseImg.loadPixels();
  for (let y=0;y<256;y++){
    for (let x=0;x<256;x++){
      const i = (y*256 + x)*4;
      noiseImg.pixels[i] = 0;
      noiseImg.pixels[i+1] = 0;
      noiseImg.pixels[i+2] = 0;
      noiseImg.pixels[i+3] = 0;
    }
  }
  noiseImg.updatePixels();
}

// animate moving noise using Perlin noise with time offset
function updateNoise(){
  if (!noiseImg) return;
  const t = millis() * 0.001;
  const scale = 0.08;
  const flicker = 0.35 + 0.15 * sin(t*2.0);
  noiseImg.loadPixels();
  for (let y=0;y<256;y++){
    for (let x=0;x<256;x++){
      const i = (y*256 + x)*4;
      const n = noise(x*scale + t*0.6, y*scale + t*0.4);
      // threshold to get speckle; add some hot-pink sparks
      let a = 0;
      let r = 0, g = 0, b = 0;
      if (n > 0.72 + flicker*0.08) {
        // brighter spark
        r = 255; g = 30; b = 140;
        a = 48;
      } else if (n > 0.56) {
        // brighter grain
        r = 200 * (n-0.56) * 0.8;
        g = 0;
        b = 140 * (n-0.56) * 0.6;
        a = 28;
      } else if (n > 0.5) {
        a = 16;
      }
      noiseImg.pixels[i] = r;
      noiseImg.pixels[i+1] = g;
      noiseImg.pixels[i+2] = b;
      noiseImg.pixels[i+3] = a;
    }
  }
  noiseImg.updatePixels();
}

function windowResized(){
  resizeCanvas(windowWidth, windowHeight);
  // reposition sliders based on new width
  if (sliders.pixelSize) sliders.pixelSize.position(uiX(), 100);
  if (sliders.posterize) sliders.posterize.position(uiX(), 160);
  if (sliders.shadows) sliders.shadows.position(uiX(), 220);
  if (sliders.midtones) sliders.midtones.position(uiX(), 280);
  if (sliders.highlights) sliders.highlights.position(uiX(), 340);
  if (sliders.luminance) sliders.luminance.position(uiX(), 400);
  // groups will be positioned in draw based on measured heights
  if (paletteGroupEl) paletteGroupEl.position(uiX(), paletteLabelY + 12);
  generateNoise();
  // center the start button if visible
  if (uploadButton) {
    uploadButton.position(width / 2, height / 2 + 40);
    uploadButton.style("transform", "translate(-50%, 0px)");
  }
}

// history helpers
function snapshotState(){
  return {
    pixelSize: sliders.pixelSize.value(),
    posterize: sliders.posterize.value(),
    shadows: sliders.shadows.value(),
    midtones: sliders.midtones.value(),
    highlights: sliders.highlights.value(),
    luminance: sliders.luminance.value(),
    palette: selectedPaletteName,
    algo: selectedAlgoName
  };
}
function applyState(snap){
  sliders.pixelSize.value(snap.pixelSize);
  sliders.posterize.value(snap.posterize);
  sliders.shadows.value(snap.shadows);
  sliders.midtones.value(snap.midtones);
  sliders.highlights.value(snap.highlights);
  sliders.luminance.value(snap.luminance);
  selectPalette(snap.palette);
  selectAlgo(snap.algo);
}
function pushHistory(){
  historyStack.push(snapshotState());
  if (historyStack.length>50) historyStack.shift();
  redoStack = [];
}
function scheduleHistoryPush(){
  if (historyCooldown>0) return;
  historyCooldown = 10;
  setTimeout(() => {
    pushHistory();
    historyCooldown = 0;
  }, 150);
}
function undo(){
  if (historyStack.length===0) return;
  const current = snapshotState();
  const prev = historyStack.pop();
  redoStack.push(current);
  applyState(prev);
}
function redo(){
  if (redoStack.length===0) return;
  const current = snapshotState();
  const nxt = redoStack.pop();
  historyStack.push(current);
  applyState(nxt);
}

// editor control buttons
const ctrlBtnSize = 28;
function drawEditorControls(x, y){
  drawCtrlButton(x, y, "reset");
  drawCtrlButton(x, y+ctrlBtnSize+6, "undo");
  drawCtrlButton(x, y+2*(ctrlBtnSize+6), "redo");
}
function drawCtrlButton(x, y, kind){
  push();
  noFill();
  stroke(255);
  strokeWeight(2);
  rect(x, y, ctrlBtnSize, ctrlBtnSize);
  // pixel icons
  noStroke();
  fill(255);
  if (kind==="reset"){
    // proper X: draw both diagonals densely
    for (let i=4;i<ctrlBtnSize-4;i+=2){
      const d = i-4;
      rect(x+4+d, y+4+d, 2, 2);
      rect(x+4+d, y+ctrlBtnSize-6-d, 2, 2);
      // thicken by adding neighbor pixels
      rect(x+5+d, y+4+d, 2, 2);
      rect(x+4+d, y+5+d, 2, 2);
      rect(x+5+d, y+ctrlBtnSize-6-d, 2, 2);
      rect(x+4+d, y+ctrlBtnSize-7-d, 2, 2);
    }
  } else if (kind==="undo"){
    for (let i=0;i<5;i++){
      rect(x+6+i*3, y+14, 2, 2);
      rect(x+6, y+10+i*2, 2, 2);
    }
  } else if (kind==="redo"){
    for (let i=0;i<5;i++){
      rect(x+ctrlBtnSize-12-i*3, y+14, 2, 2);
      rect(x+ctrlBtnSize-12, y+10+i*2, 2, 2);
    }
  }
  pop();
  if (!drawEditorControls.hitboxes) drawEditorControls.hitboxes = {};
  drawEditorControls.hitboxes[kind] = {x, y, w: ctrlBtnSize, h: ctrlBtnSize};
}

function mousePressed(){
  if (state==="editor" && drawEditorControls.hitboxes){
    const hb = drawEditorControls.hitboxes;
    const order = ["reset","undo","redo"];
    for (let k of order){
      const b = hb[k];
      if (b && mouseX>=b.x && mouseX<=b.x+b.w && mouseY>=b.y && mouseY<=b.y+b.h){
        if (k==="reset"){
          fadeAlpha = 255;
          state = "start";
          removeElements();
          uploadButton=createButton("Upload Image");
          uploadButton.addClass("btn btn-outline");
          uploadButton.position(width/2,height/2+40);
          uploadButton.style("transform","translate(-50%, 0px)");
          uploadButton.mousePressed(()=>fileInput.elt.click());
        } else if (k==="undo"){
          undo();
        } else if (k==="redo"){
          redo();
        }
        break;
      }
    }
  }
}
