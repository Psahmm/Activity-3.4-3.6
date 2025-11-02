import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import * as dat from 'lil-gui'
import * as CANNON from 'cannon-es'

/* Debug GUI */
const gui = new dat.GUI()
const debugObject = {}

/* Canvas and Scene */
const canvas = document.querySelector('canvas.webgl')
const scene = new THREE.Scene()

/* Environment Map */
const cubeTextureLoader = new THREE.CubeTextureLoader()
const environmentMap = cubeTextureLoader.load([
  '/textures/environmentMaps/0/px.png',
  '/textures/environmentMaps/0/nx.png',
  '/textures/environmentMaps/0/py.png',
  '/textures/environmentMaps/0/ny.png',
  '/textures/environmentMaps/0/pz.png',
  '/textures/environmentMaps/0/nz.png'
])
scene.background = environmentMap

/* Physics World */
const world = new CANNON.World()
world.gravity.set(0, -9.82, 0)
world.broadphase = new CANNON.SAPBroadphase(world)
world.allowSleep = true

const defaultMaterial = new CANNON.Material('default')
const defaultContactMaterial = new CANNON.ContactMaterial(
  defaultMaterial, defaultMaterial, { friction: 0.1, restitution: 0.7 }
)
world.addContactMaterial(defaultContactMaterial)
world.defaultContactMaterial = defaultContactMaterial

/* Floor */
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.MeshStandardMaterial({
    color: '#777', metalness: 0.3, roughness: 0.4,
    envMap: environmentMap, envMapIntensity: 0.5
  })
)
floor.rotation.x = -Math.PI * 0.5
floor.receiveShadow = true
scene.add(floor)

/* Physics Floor */
const floorShape = new CANNON.Plane()
const floorBody = new CANNON.Body({ mass: 0, material: defaultMaterial })
floorBody.addShape(floorShape)
floorBody.quaternion.setFromAxisAngle(new CANNON.Vec3(-1, 0, 0), Math.PI * 0.5)
world.addBody(floorBody)

/* Sound */
const hitSound = new Audio('/sounds/hit.mp3')
const playHitSound = (collision) => {
  const impact = collision.contact.getImpactVelocityAlongNormal()
  if (impact > 1.5) {
    hitSound.volume = Math.random()
    hitSound.currentTime = 0
    hitSound.play()
  }
}

/* Object Arrays */
const objectsToUpdate = []

/* Sphere */
const sphereGeometry = new THREE.SphereGeometry(1, 20, 20)
const sphereMaterial = new THREE.MeshStandardMaterial({
  metalness: 0.3, roughness: 0.4, envMap: environmentMap, envMapIntensity: 0.5
})
const createSphere = (radius, position) => {
  const mesh = new THREE.Mesh(sphereGeometry, sphereMaterial)
  mesh.scale.set(radius, radius, radius)
  mesh.castShadow = true
  mesh.position.copy(position)
  scene.add(mesh)

  const shape = new CANNON.Sphere(radius)
  const body = new CANNON.Body({
    mass: 1, position: new CANNON.Vec3(0, 3, 0),
    shape, material: defaultMaterial
  })
  body.position.copy(position)
  body.addEventListener('collide', playHitSound)
  world.addBody(body)
  objectsToUpdate.push({ mesh, body })
}

/* Box */
const boxGeometry = new THREE.BoxGeometry(1, 1, 1)
const boxMaterial = new THREE.MeshStandardMaterial({
  metalness: 0.3, roughness: 0.4, envMap: environmentMap, envMapIntensity: 0.5
})
const createBox = (width, height, depth, position) => {
  const mesh = new THREE.Mesh(boxGeometry, boxMaterial)
  mesh.scale.set(width, height, depth)
  mesh.castShadow = true
  mesh.position.copy(position)
  scene.add(mesh)

  const shape = new CANNON.Box(new CANNON.Vec3(width * 0.5, height * 0.5, depth * 0.5))
  const body = new CANNON.Body({
    mass: 1, position: new CANNON.Vec3(0, 3, 0),
    shape, material: defaultMaterial
  })
  body.position.copy(position)
  body.addEventListener('collide', playHitSound)
  world.addBody(body)
  objectsToUpdate.push({ mesh, body })
}

/* GUI Buttons */
debugObject.createSphere = () => {
  createSphere(
    Math.random() * 0.5,
    { x: (Math.random() - 0.5) * 3, y: 3, z: (Math.random() - 0.5) * 3 }
  )
}
gui.add(debugObject, 'createSphere')

debugObject.createBox = () => {
  createBox(
    Math.random(), Math.random(), Math.random(),
    { x: (Math.random() - 0.5) * 3, y: 3, z: (Math.random() - 0.5) * 3 }
  )
}
gui.add(debugObject, 'createBox')

debugObject.reset = () => {
  for (const obj of objectsToUpdate) {
    obj.body.removeEventListener('collide', playHitSound)
    world.removeBody(obj.body)
    scene.remove(obj.mesh)
  }
  objectsToUpdate.splice(0, objectsToUpdate.length)
}
gui.add(debugObject, 'reset')

/* Lights */
scene.add(new THREE.AmbientLight(0xffffff, 0.7))
const dirLight = new THREE.DirectionalLight(0xffffff, 0.2)
dirLight.position.set(5, 5, 5)
dirLight.castShadow = true
dirLight.shadow.mapSize.set(1024, 1024)
scene.add(dirLight)

/* Camera */
const sizes = { width: window.innerWidth, height: window.innerHeight }
const camera = new THREE.PerspectiveCamera(75, sizes.width / sizes.height, 0.1, 100)
camera.position.set(-3, 3, 3)
scene.add(camera)

/* Controls */
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true

/* Renderer */
const renderer = new THREE.WebGLRenderer({ canvas })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.setSize(sizes.width, sizes.height)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

/* Resize */
window.addEventListener('resize', () => {
  sizes.width = window.innerWidth
  sizes.height = window.innerHeight
  camera.aspect = sizes.width / sizes.height
  camera.updateProjectionMatrix()
  renderer.setSize(sizes.width, sizes.height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
})

/* Animation */
const clock = new THREE.Clock()
let oldElapsedTime = 0
const tick = () => {
  const elapsed = clock.getElapsedTime()
  const delta = elapsed - oldElapsedTime
  oldElapsedTime = elapsed
  world.step(1 / 60, delta, 3)
  for (const obj of objectsToUpdate) {
    obj.mesh.position.copy(obj.body.position)
    obj.mesh.quaternion.copy(obj.body.quaternion)
  }
  controls.update()
  renderer.render(scene, camera)
  requestAnimationFrame(tick)
}
tick()
