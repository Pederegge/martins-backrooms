// Det du ville hatt med deg dit i historien, uten å røre den lagrede turen.
export const SCENE_TRIP = (map, more = {}) => ({ map, lives: 5, time: 0, core: true, friends: null, sword: null, stage: null, skills: ['fart'], waiting: [], ...more });

// Linsa slik den heter på et fullformatkamera i 16:9. Spillet måler den i grader fra topp til bunn.
export const mmOf = (fov) => 10.125 / Math.tan((fov * Math.PI) / 360);
export const fovOf = (mm) => (Math.atan(10.125 / mm) * 360) / Math.PI;
