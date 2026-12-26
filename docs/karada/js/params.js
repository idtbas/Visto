// Alle Regler der App. Bereich, wenn nicht anders angegeben: -100 … 100, Mitte = Grundform.
// spot: Koerperstelle, auf die die Hinweislinie zeigt [Knochen, Versatz x, y, z in Metern]
const s = (id, label, spot, o = {}) => ({ id, label, spot, min: -100, max: 100, def: 0, ...o });
const only = (b) => ({ base: b });
const pos = { min: 0 };

export const GROUPS = [
  { id: 'statur', label: 'Statur', cam: 'full', items: [
    s('height', 'Größe', ['head', 0, .2, 0], { min: 150, max: 230, def: 172, unit: ' cm' }),
    s('fat', 'Fülle', ['spine', .1, .02, .02]),
    s('mass', 'Muskelmasse', ['leftUpperArm', .1, .03, .02], { min: 0, def: 15 }),
    s('defi', 'Definition', ['spine', .02, .06, .1], { min: 0, def: 20 }),
    s('head', 'Kopfgröße', ['head', .09, .12, 0], { def: -35 }),
    s('torsoL', 'Oberkörper-Länge', ['chest', .1, 0, 0]),
    s('legL', 'Beinlänge', ['leftUpperLeg', .08, -.2, 0], { def: 15 }),
    s('chibi', 'Chibi', ['head', .09, .16, 0], pos),
  ] },
  { id: 'torso', label: 'Oberkörper', cam: 'torso', items: [
    s('shoulder', 'Schulterbreite', ['leftUpperArm', .02, .02, 0]),
    s('trap', 'Nacken', ['neck', .06, -.01, 0]),
    s('chestW', 'Brustkorb-Breite', ['upperChest', .11, -.02, 0]),
    s('chestD', 'Brustkorb-Tiefe', ['upperChest', .04, .02, .09]),
    s('bust', 'Brust', ['upperChest', .06, -.03, .1], only('f')),
    s('back', 'Rückenbreite', ['chest', .12, .06, -.03]),
    s('waist', 'Taille', ['spine', .09, .1, 0]),
    s('belly', 'Bauch', ['spine', 0, 0, .1]),
    s('neckL', 'Halslänge', ['neck', .035, .04, 0]),
    s('neckW', 'Halsdicke', ['neck', .035, .03, 0]),
  ] },
  { id: 'arme', label: 'Arme', cam: 'arms', items: [
    s('armL', 'Armlänge', ['leftLowerArm', 0, 0, 0]),
    s('upperArm', 'Oberarme', ['leftUpperArm', .12, .02, .02]),
    s('foreArm', 'Unterarme', ['leftLowerArm', .07, .02, .02]),
    s('wrist', 'Handgelenke', ['leftHand', 0, .01, .01]),
    s('hand', 'Handgröße', ['leftHand', .08, 0, 0]),
  ] },
  { id: 'beine', label: 'Hüfte & Beine', cam: 'legs', items: [
    s('hip', 'Hüftbreite', ['leftUpperLeg', .07, .03, 0]),
    s('glute', 'Gesäß', ['hips', .07, -.04, -.09]),
    s('thigh', 'Oberschenkel', ['leftUpperLeg', .06, -.13, .02]),
    s('calf', 'Waden', ['leftLowerLeg', .04, -.12, -.03]),
    s('shank', 'Unterschenkel-Länge', ['leftLowerLeg', .04, -.25, 0]),
    s('ankle', 'Knöchel', ['leftFoot', .03, .05, 0]),
    s('foot', 'Fußgröße', ['leftToes', .03, 0, 0]),
  ] },
  { id: 'muskeln', label: 'Muskeln', cam: 'torso', items: [
    s('mShoulder', 'Schultern', ['leftUpperArm', .03, .035, 0]),
    s('mArm', 'Arme', ['leftUpperArm', .13, 0, .03]),
    s('mChest', 'Brustmuskel', ['upperChest', .06, .02, .09]),
    s('mAbs', 'Bauchmuskeln', ['spine', .02, .06, .1]),
    s('mBack', 'Rücken', ['chest', .09, .04, -.06]),
    s('mLeg', 'Beine', ['leftUpperLeg', .03, -.2, .06]),
    s('lines', 'Anime-Linien', ['spine', 0, .09, .1], { min: 0, def: 45 }),
  ] },
  { id: 'gesicht', label: 'Gesicht', cam: 'face', items: [
    s('jawW', 'Kieferbreite', ['head', .05, .015, .04]),
    s('chin', 'Kinnlänge', ['head', 0, -.02, .075]),
    s('cheek', 'Wangen', ['head', .05, .035, .055]),
    s('faceW', 'Kopfbreite', ['head', .08, .12, 0]),
    s('nose', 'Nasengröße', ['head', 0, .035, .09]),
    s('noseY', 'Nasenhöhe', ['head', 0, .035, .09]),
    s('mouthW', 'Mundbreite', ['head', .015, .012, .08]),
    s('mouthY', 'Mundhöhe', ['head', 0, .012, .08]),
    s('browY', 'Brauenhöhe', ['head', .03, .1, .07]),
    s('browA', 'Brauenwinkel', ['head', .03, .1, .07]),
    s('browT', 'Brauenstärke', ['head', .03, .1, .07]),
    s('ear', 'Elfenohren', ['head', .085, .06, 0], pos),
    s('blush', 'Wangenröte', ['head', .045, .04, .06], { min: 0, def: 25 }),
  ] },
  { id: 'augen', label: 'Augen', cam: 'eyes', items: [
    s('eyeS', 'Augengröße', ['head', .035, .065, .07]),
    s('eyeW', 'Augenbreite', ['head', .05, .065, .065]),
    s('eyeH', 'Augenhöhe', ['head', .035, .08, .07]),
    s('eyeX', 'Augenabstand', ['head', .015, .065, .075]),
    s('eyeY', 'Augenposition', ['head', .035, .05, .07]),
    s('eyeA', 'Augenneigung', ['head', .05, .07, .06]),
    s('iris', 'Irisgröße', ['head', .033, .064, .07]),
    s('pupil', 'Pupille', ['head', .033, .064, .07]),
  ] },
  { id: 'haare', label: 'Haare', cam: 'head', items: [
    s('hairL', 'Länge', ['head', .09, 0, -.03]),
    s('hairV', 'Volumen', ['head', .1, .16, 0]),
    s('hairG', 'Glanz', ['head', .04, .2, .06], { min: 0, def: 60 }),
    s('hairTip', 'Farbverlauf', ['head', .09, .02, 0], { min: 0, def: 0 }),
  ] },
  { id: 'haut', label: 'Haut', cam: 'full', items: [
    s('gloss', 'Hautglanz', ['leftUpperArm', .1, .03, .02], { min: 0, def: 25 }),
  ] },
  { id: 'kleidung', label: 'Kleidung', cam: 'full', items: [] },
  { id: 'pose', label: 'Bewegung', cam: 'full', items: [] },
  { id: 'physik', label: 'Physik', cam: 'full', items: [
    s('wind', 'Wind', ['head', .12, .1, 0], { min: 0, max: 100, def: 18 }),
    s('windDir', 'Windrichtung', ['head', .12, .1, 0], { min: -180, max: 180, def: 115, unit: '°' }),
    s('grav', 'Schwerkraft', ['hips', 0, 0, 0], { min: 10, max: 200, def: 100, unit: ' %' }),
    s('hairS', 'Haar-Schwung', ['head', .09, 0, -.03], { min: 0, def: 50 }),
    s('clothS', 'Stoff-Leichtigkeit', ['hips', .1, 0, 0], { min: 0, def: 50 }),
    s('soft', 'Weichheit', ['chest', .06, .08, .1], { min: 0, def: 35 }),
  ] },
];
export const SLIDERS = GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.id })));
export const byId = Object.fromEntries(SLIDERS.map((i) => [i.id, i]));

/** Auswahlwerte (keine Regler) */
export const CHOICES = {
  base: 'f', face: 0, hair: 'hime', expr: 'neutral', pose: 'stand', top: 'tank', bottom: 'leggings', shoes: 1, over: 'ohne', waistw: 'ohne', irisType: 0,
  cAcc: '#ff4b33', cSkin: '#fbe3d2', cHair: '#2a2f4a', cTip: '#5a6cc4', cEye: '#d8622a', cEye2: '#ffb347', cTop: '#f4f4f2', cTop2: '#ff4b33', cBottom: '#2b2f3f', cBottom2: '#ff4b33', cShoe: '#f4f4f2', cOver: '#ff4b33', cOver2: '#ffc94d', cWaist: '#2b2f3f', cWaist2: '#ff4b33',
};
export const defaults = () => ({ ...Object.fromEntries(SLIDERS.map((i) => [i.id, i.def])), ...CHOICES });
