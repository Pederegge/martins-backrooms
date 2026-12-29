// De store lekene i portalhallen, de samme som i lekeboksen i Sandbox: kjempeballen, kjempeanda, kjempebananen og en bukett ballonger.
// De ligger ute på gulvet mellom bordtennisbordet og benken foran scenen, med luft rundt og ingen portal i veien. leker.js regner dem ut og sender dem til vennene som de andre lekene.
import * as THREE from 'three';
import { paint } from './formfarge.js';
import { BENCHES } from './plantegning.js';
import { PLASTIC } from './stoffer.js';

const { x: X, z: Z } = BENCHES[1];
export const LIGHT = 0.4; // så hardt gulvet drar i deg når du holder ballongene, der 1 er som ellers

const grown = (make, big) => () => make().map((g) => g.scale(big, big, big));

function bunch() {
  const parts = [];
  const knot = new THREE.Vector3(0, -0.42, 0);
  for (const [x, y, z, colour, dark] of [[-0.15, 0.02, 0.04, '#ff3f7f', '#a81f4c'], [0.15, 0, 0.07, '#ffcf2a', '#a87a10'], [0.01, 0.17, -0.08, '#3fb4ff', '#1a5f9c']]) {
    parts.push(paint(new THREE.SphereGeometry(0.15, 30, 22).scale(1, 1.16, 1).translate(x, y, z), (px, py) => (py < y - 0.16 ? dark : colour), 0.03, PLASTIC));
    parts.push(paint(new THREE.ConeGeometry(0.028, 0.04, 12).translate(x, y - 0.185, z), dark, 0, PLASTIC));
    const string = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, y - 0.2, z), new THREE.Vector3(x * 0.8, -0.3, z * 0.8), knot);
    parts.push(paint(new THREE.TubeGeometry(string, 10, 0.0035, 5), '#f4ead2', 0));
  }
  parts.push(paint(new THREE.TorusGeometry(0.018, 0.007, 7, 16).translate(knot.x, knot.y, knot.z), '#f4ead2', 0));
  return parts;
}

// ball, banana og duck er formene i leker.js. den er plassen deres, og lifts stiger i stedet for å falle.
export const giants = ({ ball, banana, duck }) => [
  { make: grown(ball.make, 2.5), r: ball.r * 2.5, spring: 0.72, air: 0.6, voice: 'ball', giant: true, den: [X + 0.75, ball.r * 2.5, Z - 2.3] },
  { make: grown(duck.make, 5), r: 0.38, spring: 0.5, voice: 'and', giant: true, den: [X - 0.55, 0.38, Z - 2.1], turn: 3.5 },
  { make: grown(banana.make, 5), r: 0.2, spring: 0.3, voice: 'banan', giant: true, den: [X + 0.05, 0.2, Z - 3.1], turn: 0.6 },
  { make: bunch, r: 0.3, spring: 0.35, air: 3, voice: 'ballong', giant: true, lifts: true, den: [X + 0.15, 1.9, Z - 2] },
];
