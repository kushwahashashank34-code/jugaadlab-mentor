import { COMMON_LAB_PARTS } from '../data/partsCatalog';
import { AISettings, MentorLanguage, ProjectBlueprint, ProjectThread } from '../types';

interface MentorResponse {
  reply: string;
  blueprint: ProjectBlueprint | null;
  modeLabel: string;
}

const BLUEPRINTS: Record<string, ProjectBlueprint> = {
  'plant-watering': {
    title: 'Smart Automatic Plant Watering System',
    tagline: 'Auto soil-moisture sensing with dry-run pump protection & non-blocking timing',
    difficulty: 'Beginner',
    estimatedTime: '3 – 4 hours',
    components: [
      { id: 'arduino-uno', name: 'Arduino Uno / Nano', qty: '1x', purpose: 'Reads moisture sensor & controls pump', category: 'core', estimatedCostInr: '₹280–450' },
      { id: 'soil-sensor', name: 'Capacitive Soil Moisture Sensor v1.2', qty: '1x', purpose: 'Measures soil wetness without rusting quickly', category: 'core', estimatedCostInr: '₹90–140' },
      { id: 'relay', name: '5V Single-Channel Relay Module', qty: '1x', purpose: 'Safely switches the 5V/9V water pump', category: 'core', estimatedCostInr: '₹60–90' },
      { id: 'pump', name: 'Mini 5V DC Submersible Water Pump', qty: '1x', purpose: 'Pumps water from reservoir bottle', category: 'core', estimatedCostInr: '₹95–150' },
      { id: 'breadboard', name: 'Breadboard + Jumper Wires', qty: '1 set', purpose: 'Clean solderless prototyping', category: 'core', estimatedCostInr: '₹120' },
      { id: 'battery', name: 'Separate 5V Power Bank / 2x 18650 Battery', qty: '1x', purpose: 'Powers pump separately to prevent Arduino brownouts', category: 'core', estimatedCostInr: '₹200' },
      { id: 'oled', name: '0.96" OLED Display (I2C)', qty: '1x', purpose: 'Shows live moisture % & pump status at science fair', category: 'addon', estimatedCostInr: '₹180' },
      { id: 'buzzer', name: '5V Piezo Buzzer', qty: '1x', purpose: 'Alerts when water tank is empty (dry-run guard)', category: 'addon', estimatedCostInr: '₹20' },
    ],
    substitutes: [
      {
        missingPart: 'Mini Submersible Water Pump',
        useInstead: 'SG90 Servo Motor + Plastic Bottle Tilt/Pinch Valve',
        howToAdapt: 'Use the servo arm to pinch or release a soft silicone tube from an elevated water bottle (gravity-fed drip!). Zero pump needed and judges love the mechanical jugaad.',
      },
      {
        missingPart: 'Capacitive Soil Moisture Sensor',
        useInstead: 'Two Galvanized Nails / Copper Wires + 10kΩ Resistor (Voltage Divider)',
        howToAdapt: 'Push two nails 2 cm apart into soil. Connect one to 5V, the other to A0 with a 10kΩ resistor to GND. Wet soil conducts better -> higher A0 reading. (Only power it during reading so nails do not corrode!)',
      },
      {
        missingPart: '5V Relay Module',
        useInstead: 'TIP122 / 2N2222 Transistor + 1N4007 Flyback Diode + 1kΩ Resistor',
        howToAdapt: 'Drive the pump low-side through the transistor, and put the 1N4007 diode backwards across the pump terminals to eat inductive voltage spikes.',
      },
    ],
    safetyWarnings: [
      'NEVER power the DC water pump directly from Arduino 5V pin — motor current spike causes Arduino brownout/reset.',
      'Keep electronics elevated above the water bottle; add a drip loop in wires so water cannot slide into the breadboard.',
      'Always connect pump battery GND and Arduino GND together (common ground) if sharing signals.',
    ],
    diagramModules: [
      { id: 'soil', label: 'Soil Sensor (A0)', role: 'input', pins: ['VCC', 'GND', 'AOUT'] },
      { id: 'mcu', label: 'Arduino Uno', role: 'mcu', pins: ['5V', 'GND', 'A0', 'D7', 'D8'] },
      { id: 'relay', label: '5V Relay + Pump', role: 'output', pins: ['IN (D7)', 'VCC', 'GND'] },
      { id: 'buzzer', label: 'Buzzer Alert', role: 'output', pins: ['+ (D8)', 'GND'] },
      { id: 'power', label: 'External 5V Pack', role: 'power', pins: ['+5V Pump', 'Common GND'] },
    ],
    wiring: [
      { fromModule: 'Soil Sensor', fromPin: 'VCC / GND', toModule: 'Arduino Uno', toPin: '5V / GND', wireColor: 'red', note: 'Sensor power' },
      { fromModule: 'Soil Sensor', fromPin: 'AOUT', toModule: 'Arduino Uno', toPin: 'A0', wireColor: 'blue', note: 'Analog moisture value' },
      { fromModule: 'Relay Module', fromPin: 'IN', toModule: 'Arduino Uno', toPin: 'D7', wireColor: 'green', note: 'Pump trigger signal' },
      { fromModule: 'Relay Module', fromPin: 'VCC / GND', toModule: 'Arduino Uno', toPin: '5V / GND', wireColor: 'amber', note: 'Relay coil control' },
      { fromModule: 'External 5V Pack', fromPin: '+5V -> Relay COM/NO', toModule: 'Water Pump', toPin: 'Motor + / -', wireColor: 'red', note: 'Isolated pump power' },
      { fromModule: 'Buzzer', fromPin: '+ / -', toModule: 'Arduino Uno', toPin: 'D8 / GND', wireColor: 'black', note: 'Optional dry-tank alert' },
    ],
    codeLanguage: 'cpp',
    code: `// Smart Plant Watering — Non-Blocking Engineer Edition (no freeze delay!)
const int SOIL_PIN = A0;
const int RELAY_PIN = 7;
const int BUZZER_PIN = 8;

// Calibrate these 2 numbers using Serial Monitor (dry air vs wet cup)
const int DRY_THRESHOLD = 620;
const unsigned long CHECK_INTERVAL_MS = 3000;
const unsigned long PUMP_BURST_MS = 2000;

unsigned long lastCheck = 0;
unsigned long pumpStart = 0;
bool pumpRunning = false;

void setup() {
  Serial.begin(9600);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, HIGH); // Most 5V relays are active-LOW
  Serial.println("Plant Care Engineer Ready!");
}

void loop() {
  unsigned long now = millis();

  if (pumpRunning && (now - pumpStart >= PUMP_BURST_MS)) {
    digitalWrite(RELAY_PIN, HIGH);
    pumpRunning = false;
    Serial.println("Pump OFF — letting soil absorb water.");
  }

  if (!pumpRunning && (now - lastCheck >= CHECK_INTERVAL_MS)) {
    lastCheck = now;
    int raw = analogRead(SOIL_PIN);
    Serial.print("Soil Raw: ");
    Serial.println(raw);

    if (raw > DRY_THRESHOLD) {
      digitalWrite(RELAY_PIN, LOW);
      pumpRunning = true;
      pumpStart = now;
      tone(BUZZER_PIN, 1200, 120);
      Serial.println("Soil dry -> Pump ON for 2s burst.");
    }
  }
}`,
    setupSteps: [
      'Install Arduino IDE (v2.x) on PC/laptop and connect Arduino Uno via USB.',
      'Upload the code first WITHOUT connecting the pump, open Serial Monitor at 9600 baud.',
      'Hold the soil sensor in dry air (note value, e.g. ~750) and in damp soil (note value, e.g. ~380), then set DRY_THRESHOLD halfway (~560).',
      'Wire the relay & external 5V pump battery cleanly on breadboard, test a 2-second burst.',
    ],
    optimizationTips: [
      'Use millis() pulse watering (2s ON, 10s soak wait) instead of continuous pumping — prevents muddy overflow.',
      'Average 5 analogRead() samples to remove noisy sensor spikes.',
      'Use capacitive sensor instead of resistive forks so copper does not corrode in 3 days.',
    ],
    upgrades: [
      { level: 'v1 — Working Prototype', title: 'Auto Moisture + Relay Burst', details: 'Reliable threshold watering with soak pause and Serial logs.' },
      { level: 'v2 — Smart Exhibition', title: 'OLED + Tank Level Float Switch', details: 'Live moisture % bar on OLED and buzzer alarm if water bottle runs empty.' },
      { level: 'v3 — IoT Cloud Edition', title: 'ESP32 + Weather-Aware Watering', details: 'Connects to Wi-Fi, logs moisture to Google Sheets / Blynk, and skips watering if rain is forecast.' },
    ],
    dataStorage: 'v1 stores nothing externally (live RAM + Serial Monitor at 9600 baud). For v2/v3: save daily moisture & pump logs to Arduino EEPROM (last 50 readings) or send JSON over ESP32 Wi-Fi to Firebase / Google Sheets Webhook.',
    realLifeUses: [
      'Precision drip irrigation on Indian farms (saves 40–60% water).',
      'Automated greenhouse & vertical farming climate systems.',
      'Smart city parks & rooftop terrace gardens when owners travel.',
    ],
    projectBrief: 'Our Smart Automatic Plant Watering System monitors real-time soil moisture using a capacitive sensor and triggers short, calibrated water bursts only when soil drops below target moisture—eliminating over-watering, root rot, and wasted water.',
    vivaQA: [
      { question: 'Why did you use a Relay instead of connecting the pump directly to Arduino?', answer: 'Arduino digital pins supply max 20–40 mA, whereas a DC pump pulls 200–500 mA and creates back-EMF spikes that can reset or damage the microcontroller.' },
      { question: 'How do you prevent over-watering when water takes time to soak?', answer: 'We use non-blocking millis() burst cycles: 2 seconds of pumping followed by a soak delay before re-measuring.' },
      { question: 'What happens if the soil sensor is resistive instead of capacitive?', answer: 'Resistive probes suffer electrolysis/corrosion over time; capacitive sensors have no exposed metal and last much longer.' },
    ],
  },

  'sign-glove': {
    title: 'Sign-to-Speech Assistive Smart Glove',
    tagline: 'Converts finger-bend gestures into spoken words / screen text for speech-impaired users',
    difficulty: 'Intermediate',
    estimatedTime: '5 – 6 hours',
    components: [
      { id: 'arduino-uno', name: 'Arduino Nano / ESP32', qty: '1x', purpose: 'Reads finger analog voltages & matches gesture table', category: 'core', estimatedCostInr: '₹320–450' },
      { id: 'flex-mpu', name: 'Flex Sensors (2.2" or 4.5")', qty: '2–4x', purpose: 'Detects finger bending via resistance change', category: 'core', estimatedCostInr: '₹350–650 each' },
      { id: 'resistor-10k', name: '10kΩ Resistors', qty: '4x', purpose: 'Forms voltage divider with each flex sensor', category: 'core', estimatedCostInr: '₹10' },
      { id: 'oled', name: '0.96" I2C OLED Display', qty: '1x', purpose: 'Displays recognized phrase clearly on wrist/glove', category: 'core', estimatedCostInr: '₹180' },
      { id: 'hc05', name: 'HC-05 Bluetooth Module (or ESP32 BLE)', qty: '1x', purpose: 'Sends phrase to Android phone Text-to-Speech app', category: 'addon', estimatedCostInr: '₹240' },
      { id: 'flex-mpu-tilt', name: 'MPU6050 Accelerometer/Gyro', qty: '1x', purpose: 'Adds wrist tilt gestures (Hello vs Thank You)', category: 'addon', estimatedCostInr: '₹140' },
    ],
    substitutes: [
      {
        missingPart: 'Expensive Commercial Flex Sensors',
        useInstead: 'DIY Velostat / Pencil-Graphite Paper Flex Sensor',
        howToAdapt: 'Coat thick paper strip heavily with 6B/8B graphite pencil, sandwich copper foil tape on two ends, and tape inside glove fingers. Bending changes resistance cleanly from ~5kΩ to ~25kΩ! Costs ₹20 instead of ₹1,500.',
      },
      {
        missingPart: 'HC-05 Bluetooth + Phone TTS',
        useInstead: 'DFPlayer Mini MP3 + 3W Speaker OR OLED + Buzzer Codes',
        howToAdapt: 'Store pre-recorded MP3 files ("Water", "Help", "Thank You") on microSD in DFPlayer Mini for standalone voice output without needing a phone.',
      },
      {
        missingPart: 'MPU6050 Gyro',
        useInstead: 'Tilt Ball Switch (SW-520D)',
        howToAdapt: 'A ₹15 tilt switch on a digital pin detects palm-up vs palm-down orientation cleanly.',
      },
    ],
    safetyWarnings: [
      'Secure solder joints / jumper wires inside cloth loops with hot-glue strain relief — finger flexing snaps bare wires fast.',
      'If using HC-05 Bluetooth with Arduino 5V TX, use a 1kΩ + 2kΩ voltage divider on HC-05 RX (it expects 3.3V logic).',
      'Never leave bare resistor leads touching skin; cover wiring underside with cotton/electrical tape.',
    ],
    diagramModules: [
      { id: 'flex', label: 'Flex Sensors + 10kΩ Dividers', role: 'input', pins: ['A0 (Thumb)', 'A1 (Index)', 'A2 (Middle)'] },
      { id: 'mcu', label: 'Arduino Nano / ESP32', role: 'mcu', pins: ['A0–A2', 'A4/A5 (I2C)', 'D10/D11 (BT)'] },
      { id: 'oled', label: '0.96" OLED (Wrist)', role: 'output', pins: ['SDA (A4)', 'SCL (A5)'] },
      { id: 'bt', label: 'HC-05 / Phone TTS', role: 'output', pins: ['TX -> D10', 'RX <- D11'] },
      { id: 'power', label: '5V Power Bank / Li-Po', role: 'power', pins: ['5V / VIN', 'GND'] },
    ],
    wiring: [
      { fromModule: 'Flex Sensor 1–3', fromPin: 'Voltage Divider Midpoint', toModule: 'Arduino', toPin: 'A0, A1, A2', wireColor: 'blue', note: '10kΩ pull-down to GND' },
      { fromModule: 'OLED Display', fromPin: 'SDA / SCL', toModule: 'Arduino Uno/Nano', toPin: 'A4 / A5', wireColor: 'green', note: 'I2C address 0x3C' },
      { fromModule: 'HC-05 Bluetooth', fromPin: 'TX / RX', toModule: 'Arduino', toPin: 'D10 / D11 (via divider)', wireColor: 'amber', note: '9600 baud Serial' },
      { fromModule: 'Power Bank', fromPin: '5V / GND', toModule: 'All Modules', toPin: '5V / GND Bus', wireColor: 'red', note: 'Common ground mandatory' },
    ],
    codeLanguage: 'cpp',
    code: `// Sign-to-Speech Glove — Stable Debounced Gesture Matcher
#include <SoftwareSerial.h>
SoftwareSerial btSerial(10, 11); // RX, TX

const int F1 = A0, F2 = A1, F3 = A2;
const int BEND_TH = 480; // Calibrate per finger in Serial Monitor
String lastSpoken = "";
unsigned long lastEmitMs = 0;

void setup() {
  Serial.begin(9600);
  btSerial.begin(9600);
  Serial.println("Sign-to-Speech Glove Ready");
}

void loop() {
  int b1 = analogRead(F1) > BEND_TH ? 1 : 0;
  int b2 = analogRead(F2) > BEND_TH ? 1 : 0;
  int b3 = analogRead(F3) > BEND_TH ? 1 : 0;

  String phrase = "";
  if (b1 == 0 && b2 == 0 && b3 == 0) phrase = "HELLO";
  else if (b1 == 1 && b2 == 0 && b3 == 0) phrase = "NEED WATER";
  else if (b1 == 1 && b2 == 1 && b3 == 0) phrase = "THANK YOU";
  else if (b1 == 1 && b2 == 1 && b3 == 1) phrase = "EMERGENCY HELP";

  unsigned long now = millis();
  if (phrase != "" && (phrase != lastSpoken || now - lastEmitMs > 3000)) {
    lastSpoken = phrase;
    lastEmitMs = now;
    Serial.println(phrase);
    btSerial.println(phrase); // Android MIT App Inventor speaks this!
  }
}`,
    setupSteps: [
      'Build 3 voltage dividers (5V -> Flex Sensor -> Analog Pin -> 10kΩ -> GND) on a small breadboard first.',
      'Read flat vs bent values on Serial Monitor and update BEND_TH.',
      'Pair HC-05 with an Android phone running a free MIT App Inventor / Serial Bluetooth TTS app that speaks incoming text.',
      'Stitch sensors onto a cotton glove using thread loops (not rigid glue on the bend point).',
    ],
    optimizationTips: [
      'Add a 3-second cooldown + debounce check so the phone does not repeat "NEED WATER" 20 times a second.',
      'Auto-calibrate flat hand baseline for 2 seconds at boot so different hand sizes work effortlessly.',
      'Use ESP32 BLE instead of HC-05 to eliminate external Bluetooth wiring altogether.',
    ],
    upgrades: [
      { level: 'v1 — Core Glove', title: '3-Finger DIY Flex + Serial/OLED', details: 'Detects 6–8 clear daily phrases on wrist OLED.' },
      { level: 'v2 — Voice & Tilt', title: 'Bluetooth Phone TTS + MPU6050', details: 'Speaks phrases out loud and separates 15+ signs using wrist orientation.' },
      { level: 'v3 — Edge AI', title: 'ESP32 TinyML Gesture Classifier', details: 'Trains a lightweight k-NN / Edge Impulse model on dynamic hand motion.' },
    ],
    dataStorage: 'Gesture-to-phrase lookup table lives inside Arduino flash memory (PROGMEM). For v2/v3, user custom phrases can be saved in EEPROM or synced with a phone companion app via JSON.',
    realLifeUses: [
      'Assistive communication for speech- & hearing-impaired students in classrooms.',
      'Hospital ICU bedside alert gloves for non-verbal patients.',
      'VR/AR hand-tracking & industrial tele-operation gloves.',
    ],
    projectBrief: 'The Sign-to-Speech Smart Glove bridges the communication gap for speech-impaired individuals by converting finger flex patterns into readable OLED text and spoken audio through a smartphone or onboard speaker.',
    vivaQA: [
      { question: 'Why is a 10kΩ resistor needed with the flex sensor?', answer: 'A flex sensor only changes resistance; Arduino reads voltage, so we pair it with a fixed resistor to create a voltage divider.' },
      { question: 'How did you stop false triggers while moving fingers between signs?', answer: 'We added threshold hysteresis and a cooldown timer using millis() so only stable held gestures trigger speech.' },
    ],
  },

  'blind-stick': {
    title: 'Smart Ultrasonic Stick / Cap for Visually Impaired',
    tagline: 'Dual obstacle & water-puddle detection with distance-graded vibration + buzzer',
    difficulty: 'Beginner',
    estimatedTime: '2.5 – 3.5 hours',
    components: [
      { id: 'arduino-uno', name: 'Arduino Nano / Uno', qty: '1x', purpose: 'Calculates ultrasonic echo time & controls alert rate', category: 'core', estimatedCostInr: '₹280' },
      { id: 'ultrasonic', name: 'HC-SR04 Ultrasonic Sensor', qty: '1x', purpose: 'Measures front obstacle distance (2 cm – 300 cm)', category: 'core', estimatedCostInr: '₹75' },
      { id: 'buzzer', name: 'Active Piezo Buzzer', qty: '1x', purpose: 'Faster beeps as obstacle gets closer', category: 'core', estimatedCostInr: '₹20' },
      { id: 'vib-motor', name: 'Coin Vibration Motor + Transistor', qty: '1x', purpose: 'Silent haptic alert in noisy traffic', category: 'addon', estimatedCostInr: '₹55' },
      { id: 'soil-sensor', name: 'Water/Rain Tip Sensor (at stick base)', qty: '1x', purpose: 'Detects water puddles on footpath', category: 'addon', estimatedCostInr: '₹45' },
      { id: 'battery', name: '9V Battery / Compact 5V Power Bank', qty: '1x', purpose: 'Portable wearable power', category: 'core', estimatedCostInr: '₹150' },
    ],
    substitutes: [
      {
        missingPart: 'Coin Vibration Motor',
        useInstead: 'Old Phone Vibrator Motor (or Buzzer + Bright Red LED)',
        howToAdapt: 'Salvage a tiny vibrator motor from an old broken feature phone/controller and drive it via a 2N2222 transistor + 1N4007 diode.',
      },
      {
        missingPart: 'HC-SR04 Ultrasonic Sensor',
        useInstead: 'IR Obstacle Avoidance Module',
        howToAdapt: 'Works up to ~20–30 cm indoors, though ultrasonic is much better outdoors in bright sunlight.',
      },
    ],
    safetyWarnings: [
      'Avoid cheap rectangular 9V zinc-carbon batteries for long demos — they drop voltage fast under buzzer load; prefer a slim USB 5V power bank.',
      'Point the ultrasonic sensor slightly upward (~10°) on a stick so it does not falsely detect the ground itself.',
    ],
    diagramModules: [
      { id: 'us', label: 'HC-SR04 Ultrasonic', role: 'input', pins: ['TRIG (D9)', 'ECHO (D10)'] },
      { id: 'water', label: 'Puddle Sensor (Opt.)', role: 'input', pins: ['A0'] },
      { id: 'mcu', label: 'Arduino Nano', role: 'mcu', pins: ['D9', 'D10', 'D5', 'D6', 'A0'] },
      { id: 'alert', label: 'Buzzer + Vibration', role: 'output', pins: ['D5 (Buzzer)', 'D6 (Vib)'] },
      { id: 'power', label: '5V USB Power Bank', role: 'power', pins: ['5V USB', 'GND'] },
    ],
    wiring: [
      { fromModule: 'HC-SR04', fromPin: 'VCC / GND', toModule: 'Arduino', toPin: '5V / GND', wireColor: 'red' },
      { fromModule: 'HC-SR04', fromPin: 'TRIG / ECHO', toModule: 'Arduino', toPin: 'D9 / D10', wireColor: 'blue' },
      { fromModule: 'Buzzer', fromPin: '+ / -', toModule: 'Arduino', toPin: 'D5 / GND', wireColor: 'green' },
      { fromModule: 'Vibration Motor', fromPin: 'Via 2N2222 Base 1kΩ', toModule: 'Arduino', toPin: 'D6', wireColor: 'amber' },
    ],
    codeLanguage: 'cpp',
    code: `// Smart Ultrasonic Stick — Distance-Graded Non-Blocking Beep
const int TRIG = 9, ECHO = 10, BUZZER = 5, VIB = 6;
unsigned long lastPing = 0, lastBeep = 0;
int distCm = 200;
bool beepState = false;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(VIB, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  unsigned long now = millis();
  if (now - lastPing >= 80) {
    lastPing = now;
    digitalWrite(TRIG, LOW); delayMicroseconds(2);
    digitalWrite(TRIG, HIGH); delayMicroseconds(10);
    digitalWrite(TRIG, LOW);
    long dur = pulseIn(ECHO, HIGH, 20000);
    distCm = dur > 0 ? (dur * 0.034 / 2) : 200;
  }

  if (distCm < 120) {
    int interval = map(constrain(distCm, 15, 120), 15, 120, 70, 500);
    if (now - lastBeep >= (unsigned long)interval) {
      lastBeep = now;
      beepState = !beepState;
      digitalWrite(BUZZER, beepState);
      digitalWrite(VIB, beepState);
    }
  } else {
    digitalWrite(BUZZER, LOW);
    digitalWrite(VIB, LOW);
  }
}`,
    setupSteps: [
      'Mount HC-SR04 inside a small cardboard/PVC cap or stick housing so wires stay protected.',
      'Upload code and verify distances in Serial Monitor using a notebook at 30 cm, 60 cm, and 100 cm.',
      'Test haptic vibration without buzzer to verify silent mode works in crowded places.',
    ],
    optimizationTips: [
      'Use pulseIn(ECHO, HIGH, 20000) timeout so missing echoes never stall the Arduino for a full second.',
      'Take median of 3 readings to ignore single random echo glitches.',
    ],
    upgrades: [
      { level: 'v1 — Core', title: 'Ultrasonic Stick', details: 'Proportional beep & vibration for obstacles under 1.2 meters.' },
      { level: 'v2 — All-Terrain', title: 'Overhead + Puddle Dual Sensors', details: 'Cap-mounted sensor catches hanging branches while stick tip catches water puddles.' },
      { level: 'v3 — SOS Connected', title: 'ESP32 + GPS SOS Button', details: 'One press sends live Google Maps location to family via Telegram/WhatsApp bot.' },
    ],
    dataStorage: 'Runs purely in real-time RAM for instant sub-100ms reaction. Optional v3 logs SOS coordinates to Firebase/Telegram.',
    realLifeUses: [
      'Wearable mobility aids for visually impaired citizens.',
      'Car reverse parking sensors and warehouse forklift proximity alerts.',
    ],
    projectBrief: 'A low-cost wearable/cane assistive system that uses ultrasonic echolocation to translate obstacle distance into intuitive beep-and-vibration urgency alerts, working even in complete darkness.',
    vivaQA: [
      { question: 'How does the HC-SR04 calculate distance?', answer: 'It emits a 40 kHz sound pulse and measures echo return time: Distance = (Time × 0.034 cm/µs) / 2.' },
      { question: 'Why add a vibration motor when you already have a buzzer?', answer: 'In noisy Indian streets, buzzer sound gets drowned out — tactile vibration on the handle remains immediately noticeable.' },
    ],
  },

  'air-monitor': {
    title: 'Classroom Air Quality & Noise Monitor (IoT)',
    tagline: 'ESP32 live CO2/VOC + classroom dB monitor with local hotspot fallback',
    difficulty: 'Intermediate',
    estimatedTime: '4 – 5 hours',
    components: [
      { id: 'esp32', name: 'ESP32 DevKit v1 (Built-in Wi-Fi)', qty: '1x', purpose: 'Reads sensors & serves live local dashboard', category: 'core', estimatedCostInr: '₹380' },
      { id: 'gas-mq135', name: 'MQ-135 Air Quality Sensor', qty: '1x', purpose: 'Detects CO2 buildup, smoke & stale classroom air', category: 'core', estimatedCostInr: '₹120' },
      { id: 'dht11', name: 'DHT22 / DHT11 Temp & Humidity', qty: '1x', purpose: 'Tracks classroom heat & comfort index', category: 'core', estimatedCostInr: '₹110' },
      { id: 'oled', name: '0.96" OLED I2C Display', qty: '1x', purpose: 'Shows live AQI status without needing phone', category: 'core', estimatedCostInr: '₹180' },
      { id: 'mic', name: 'MAX4466 / KY-037 Sound Sensor', qty: '1x', purpose: 'Measures classroom noise spikes', category: 'addon', estimatedCostInr: '₹85' },
      { id: 'led-resistor', name: 'Green / Yellow / Red Traffic LEDs + 220Ω', qty: '3x', purpose: 'Instant visual alert when windows need opening', category: 'addon', estimatedCostInr: '₹20' },
    ],
    substitutes: [
      {
        missingPart: 'ESP32 Board',
        useInstead: 'Arduino Uno + USB Serial Python/Web Dashboard',
        howToAdapt: 'Send CSV lines over USB Serial to a laptop browser (Web Serial API) or Python script — works even without Wi-Fi!',
      },
      {
        missingPart: 'MQ-135 Sensor',
        useInstead: 'MQ-2 Gas Sensor or Photoresistor Dust Proxy',
        howToAdapt: 'MQ-2 detects smoke/LPG/air particulates nicely for demos; calibrate baseline in clean outdoor air for 5 minutes.',
      },
    ],
    safetyWarnings: [
      'ESP32 GPIO pins are STRICTLY 3.3V! MQ-135 outputs up to 5V analog -> ALWAYS use a 1kΩ + 2kΩ voltage divider before ESP32 ADC pin.',
      'School Wi-Fi often blocks device-to-device or captive-portal logins: configure ESP32 as an Access Point (AP Mode) OR connect to a phone hotspot during science fair demos!',
      'MQ-135 internal heater draws ~150 mA and gets warm — that is normal, just keep away from flammable tape.',
    ],
    diagramModules: [
      { id: 'mq', label: 'MQ-135 (via 3.3V Div)', role: 'input', pins: ['A0 -> GPIO34'] },
      { id: 'dht', label: 'DHT11/22', role: 'input', pins: ['DATA -> GPIO4'] },
      { id: 'mcu', label: 'ESP32 Wi-Fi MCU', role: 'mcu', pins: ['GPIO34', 'GPIO4', 'GPIO21/22', 'Wi-Fi AP'] },
      { id: 'oled', label: 'OLED + Traffic LEDs', role: 'output', pins: ['SDA 21', 'SCL 22', 'LEDs 18/19'] },
      { id: 'power', label: '5V USB Adapter', role: 'power', pins: ['VIN 5V', 'GND'] },
    ],
    wiring: [
      { fromModule: 'MQ-135', fromPin: 'AO (via 1k+2k divider)', toModule: 'ESP32', toPin: 'GPIO34', wireColor: 'blue', note: 'Protects 3.3V ADC!' },
      { fromModule: 'DHT11', fromPin: 'DATA', toModule: 'ESP32', toPin: 'GPIO4', wireColor: 'green', note: 'Use 3.3V VCC' },
      { fromModule: 'OLED Display', fromPin: 'SDA / SCL', toModule: 'ESP32', toPin: 'GPIO21 / GPIO22', wireColor: 'amber' },
      { fromModule: 'Power', fromPin: '5V USB', toModule: 'ESP32 + MQ-135 VCC', toPin: 'VIN / 5V', wireColor: 'red' },
    ],
    codeLanguage: 'cpp',
    code: `// Classroom Air Monitor — ESP32 Local Wi-Fi Web Server (works offline via AP!)
#include <WiFi.h>
#include <WebServer.h>

WebServer server(80);
const int MQ_PIN = 34;

void handleRoot() {
  int raw = analogRead(MQ_PIN);
  String status = raw < 1400 ? "GOOD (Fresh Air)" : (raw < 2300 ? "MODERATE (Open Window)" : "POOR (Ventilate Now!)");
  String html = "<html><head><meta http-equiv='refresh' content='3'></head><body style='font-family:sans-serif;padding:24px'>";
  html += "<h2>Classroom Air Monitor</h2><p>MQ-135 Reading: <b>" + String(raw) + "</b></p>";
  html += "<p>Status: <b>" + status + "</b></p></body></html>";
  server.send(200, "text/html", html);
}

void setup() {
  Serial.begin(115200);
  WiFi.softAP("ClassAirMonitor", "12345678"); // Zero school Wi-Fi headache!
  server.on("/", handleRoot);
  server.begin();
  Serial.print("Open in phone browser: http://");
  Serial.println(WiFi.softAPIP());
}

void loop() {
  server.handleClient();
}`,
    setupSteps: [
      'Install ESP32 board package in Arduino IDE Boards Manager.',
      'Build the 1kΩ + 2kΩ voltage divider on MQ-135 AO pin before connecting GPIO34.',
      'Upload code, connect your phone to Wi-Fi "ClassAirMonitor" (pass: 12345678), and open http://192.168.4.1.',
    ],
    optimizationTips: [
      'Use ESP32 SoftAP mode during exhibitions so school firewall/captive portal can never ruin your live demo.',
      'Let MQ-135 warm up for 2–3 minutes before judging starts for rock-steady readings.',
    ],
    upgrades: [
      { level: 'v1 — Local Live', title: 'ESP32 SoftAP Dashboard + LEDs', details: 'Any phone nearby opens the live classroom AQI page.' },
      { level: 'v2 — Data Logger', title: 'Google Sheets / ThingSpeak Cloud', details: 'Plots a 7-day graph showing CO2 spikes during crowded afternoon periods.' },
      { level: 'v3 — Auto Action', title: 'Relay Exhaust Fan Trigger', details: 'Automatically switches on a ventilation fan when air gets stale.' },
    ],
    dataStorage: 'Real-time readings sit in ESP32 RAM and render via built-in HTTP server. For historical charts, log CSV rows to SPIFFS/LittleFS flash memory (4 MB built-in) or push to Firebase / ThingSpeak every 30 seconds.',
    realLifeUses: [
      'Smart school & office HVAC ventilation optimization (improves student focus!).',
      'Factory floor gas-leak early warning systems.',
      'City hyper-local air quality sensor grids.',
    ],
    projectBrief: 'An IoT Classroom Air & Noise Monitor powered by ESP32 that hosts its own offline-safe Wi-Fi dashboard and triggers traffic-light ventilation alerts whenever stale CO2 or smoke levels rise.',
    vivaQA: [
      { question: 'Why did you use ESP32 SoftAP mode instead of school Wi-Fi?', answer: 'School networks often isolate client devices or require portal logins; SoftAP creates a guaranteed local hotspot for reliable demos.' },
      { question: 'Why is a voltage divider required on MQ-135?', answer: 'MQ-135 runs on 5V for its heater and can output >3.3V analog signals, while ESP32 ADC pins are only 3.3V tolerant.' },
    ],
  },
};

function detectBlueprintKey(text: string): string {
  const q = text.toLowerCase();
  if (q.includes('plant') || q.includes('water') || q.includes('soil') || q.includes('irrigation') || q.includes('paudha')) {
    return 'plant-watering';
  }
  if (q.includes('sign') || q.includes('glove') || q.includes('speech') || q.includes('flex') || q.includes('deaf') || q.includes('mute')) {
    return 'sign-glove';
  }
  if (q.includes('blind') || q.includes('stick') || q.includes('cap') || q.includes('visually') || q.includes('obstacle')) {
    return 'blind-stick';
  }
  if (q.includes('air') || q.includes('noise') || q.includes('mq135') || q.includes('mq-135') || q.includes('pollution') || q.includes('classroom')) {
    return 'air-monitor';
  }
  return 'custom';
}

function buildCustomBlueprint(prompt: string): ProjectBlueprint {
  const cleanTitle = prompt.trim().slice(0, 52).replace(/[?.!]+$/, '') || 'Custom Student Tech Project';
  const q = prompt.toLowerCase();
  const isWebOrAI = q.includes('website') || q.includes('app') || q.includes('ai') || q.includes('python') || q.includes('ml');
  const isRobot = q.includes('robot') || q.includes('car') || q.includes('motor') || q.includes('rover') || q.includes('line');

  if (isWebOrAI && !q.includes('arduino') && !q.includes('esp32')) {
    return {
      title: `Smart Software / AI Project: ${cleanTitle}`,
      tagline: 'Modular web + local data architecture designed for speed & easy school presentation',
      difficulty: 'Intermediate',
      estimatedTime: '4 – 6 hours',
      components: [
        { id: 'laptop', name: 'Browser + VS Code / Node / Python', qty: '1 setup', purpose: 'Core development & testing environment', category: 'core', estimatedCostInr: '₹0 (Free)' },
        { id: 'frontend', name: 'HTML / React Clean UI', qty: '1 app', purpose: 'Interactive student/user dashboard', category: 'core', estimatedCostInr: '₹0' },
        { id: 'storage', name: 'localStorage / JSON / SQLite', qty: '1 layer', purpose: 'Saves user history & results reliably', category: 'core', estimatedCostInr: '₹0' },
        { id: 'ai-api', name: 'Optional Gemini / OpenRouter Free Tier API', qty: '1 key', purpose: 'Adds live internet AI reasoning', category: 'addon', estimatedCostInr: 'Free tier' },
      ],
      substitutes: [
        { missingPart: 'Paid Cloud Server / Database', useInstead: 'Browser localStorage + Static Hosting (Cloudflare Pages / Vercel)', howToAdapt: 'Store structured JSON in localStorage with one-click JSON/PDF export — zero server bills and works offline!' },
        { missingPart: 'Paid AI API Key', useInstead: 'Rule-based NLP + Local WebLLM / Ollama', howToAdapt: 'Combine fast keyword/intent rules with optional user-supplied API key in Settings.' },
      ],
      safetyWarnings: [
        'NEVER hardcode secret API keys inside public frontend JavaScript uploaded to GitHub — keep keys in .env on a backend or user-only Settings.',
        'Always handle empty inputs and network timeouts gracefully so the demo never freezes in front of judges.',
      ],
      diagramModules: [
        { id: 'ui', label: 'Clean User Interface', role: 'input', pins: ['Prompt / Input', 'History'] },
        { id: 'mcu', label: 'Logic & AI Router', role: 'mcu', pins: ['Validator', 'API / Engine'] },
        { id: 'out', label: 'Canvas + PDF Export', role: 'output', pins: ['Live Preview', 'Download'] },
        { id: 'power', label: 'LocalStorage / JSON DB', role: 'power', pins: ['Auto-Save'] },
      ],
      wiring: [
        { fromModule: 'User Input Form', fromPin: 'Submit Event', toModule: 'Logic Engine', toPin: 'processQuery()', wireColor: 'blue' },
        { fromModule: 'Logic Engine', fromPin: 'Structured JSON', toModule: 'UI Canvas + PDF', toPin: 'renderState()', wireColor: 'green' },
        { fromModule: 'State Store', fromPin: 'JSON.stringify', toModule: 'Browser localStorage', toPin: 'Persistent Key', wireColor: 'amber' },
      ],
      codeLanguage: 'javascript',
      code: `// Clean Async Project Controller (Fast, Non-Blocking, Offline-Safe)
async function runStudentTool(userInput) {
  if (!userInput.trim()) return { error: "Please enter a valid input first." };

  const cached = localStorage.getItem("cache_" + userInput.toLowerCase());
  if (cached) return JSON.parse(cached); // Instant 0ms response!

  const result = {
    query: userInput,
    timestamp: new Date().toISOString(),
    recommendation: "Modular solution generated cleanly."
  };

  localStorage.setItem("cache_" + userInput.toLowerCase(), JSON.stringify(result));
  return result;
}`,
      setupSteps: [
        'Initialize a clean Vite or plain HTML/JS folder with zero unused dependencies.',
        'Build the core input -> output flow first before polishing colors or animations.',
        'Test offline mode + slow-network edge cases before your school demo.',
      ],
      optimizationTips: [
        'Cache repeated results in localStorage so repeat demos load instantaneously.',
        'Debounce search/typing events (250ms) to keep the UI silky smooth on low-end school laptops.',
      ],
      upgrades: [
        { level: 'v1 — Core MVP', title: 'Single-Page Working Tool', details: 'Clean input, instant output, and saved history.' },
        { level: 'v2 — Export Ready', title: 'PDF Reports + Shareable Links', details: 'Students can download clean formatted reports.' },
        { level: 'v3 — Cloud Sync', title: 'Backend API + Multi-User Login', details: 'Shared classroom repository with teacher review.' },
      ],
      dataStorage: 'Stored locally in browser localStorage (fast, zero-cost, offline-ready) with optional upgrade to SQLite / Supabase / Firebase.',
      realLifeUses: [
        'EdTech interactive learning studios & digital lab notebooks.',
        'Automated triage dashboards used in modern SaaS products.',
      ],
      projectBrief: `A focused, user-friendly software system designed around "${cleanTitle}" that prioritizes fast response times, offline resilience, and clear visual output.`,
      vivaQA: [
        { question: 'Where is user data stored and is it safe?', answer: 'Data stays locally in browser localStorage with zero third-party tracking, and can be exported as JSON/PDF anytime.' },
        { question: 'How did you optimize performance?', answer: 'We minimized bundle size, avoided blocking calls, and added local caching for instant repeat lookups.' },
      ],
    };
  }

  return {
    title: isRobot ? `Autonomous Robotics Build: ${cleanTitle}` : `Smart Embedded Prototype: ${cleanTitle}`,
    tagline: 'Modular Arduino/ESP32 architecture with safe power isolation & non-blocking code',
    difficulty: 'Intermediate',
    estimatedTime: '4 – 5 hours',
    components: [
      { id: 'arduino-uno', name: 'Arduino Uno / ESP32', qty: '1x', purpose: 'Main brain reading sensors & driving outputs', category: 'core', estimatedCostInr: '₹300–450' },
      { id: 'breadboard', name: 'Breadboard + Jumper Wires', qty: '1 set', purpose: 'Solderless circuit assembly & testing', category: 'core', estimatedCostInr: '₹120' },
      { id: isRobot ? 'dc-motor-l298n' : 'ultrasonic', name: isRobot ? '2x BO DC Motors + L298N Driver' : 'Primary Sensor Module (Ultrasonic / IR / Temp)', qty: '1x', purpose: isRobot ? 'Moves robot chassis safely' : 'Detects real-world physical input', category: 'core', estimatedCostInr: '₹150–320' },
      { id: 'battery', name: 'External 5V–9V Battery Pack (2x 18650)', qty: '1x', purpose: 'Dedicated actuator power to prevent brownouts', category: 'core', estimatedCostInr: '₹220' },
      { id: 'led-resistor', name: 'Status LEDs + 220Ω Resistors', qty: '3x', purpose: 'Instant visual debugging without laptop', category: 'addon', estimatedCostInr: '₹15' },
      { id: 'oled', name: '0.96" I2C OLED Display', qty: '1x', purpose: 'Shows live sensor readings to judges', category: 'addon', estimatedCostInr: '₹180' },
    ],
    substitutes: [
      { missingPart: 'L298N Motor Driver', useInstead: '2x TIP122 Transistors (one-way) or 5V Relay Pair', howToAdapt: 'If you only need forward drive or simple on/off actuation, transistors + flyback diodes work great and cost under ₹40.' },
      { missingPart: 'OLED Screen', useInstead: 'Arduino Serial Plotter + Built-in LED Blink Codes', howToAdapt: 'Use 1 blink = Ready, 2 blinks = Triggered, rapid blink = Fault so you can debug unplugged.' },
      { missingPart: '18650 Battery Pack', useInstead: 'USB Power Bank (5V 2A)', howToAdapt: 'A standard phone power bank gives super stable 5V power for school demos without dying mid-presentation.' },
    ],
    safetyWarnings: [
      'Never power motors, servos, or relays directly from the Arduino 5V pin — use an external battery with Common GND.',
      'Double-check VCC and GND polarity before plugging USB; reversed power fries sensors instantly.',
      'Use INPUT_PULLUP on pushbuttons so floating pins do not trigger random ghost actions.',
    ],
    diagramModules: [
      { id: 'sensor', label: 'Primary Sensor', role: 'input', pins: ['Signal -> D2/A0', 'VCC', 'GND'] },
      { id: 'mcu', label: 'Arduino / ESP32', role: 'mcu', pins: ['D2/A0', 'D5/D6', 'D13 LED'] },
      { id: 'act', label: isRobot ? 'L298N + Motors' : 'Actuator / Alert', role: 'output', pins: ['IN1 (D5)', 'IN2 (D6)'] },
      { id: 'power', label: 'External Battery + Common GND', role: 'power', pins: ['+V Load', 'GND'] },
    ],
    wiring: [
      { fromModule: 'Primary Sensor', fromPin: 'OUT / ECHO', toModule: 'Arduino', toPin: 'D2 / A0', wireColor: 'blue', note: 'Input signal' },
      { fromModule: 'Actuator / Driver', fromPin: 'IN1 / Signal', toModule: 'Arduino', toPin: 'D5 / D6 (PWM)', wireColor: 'green', note: 'PWM speed/control' },
      { fromModule: 'Status LED + 220Ω', fromPin: 'Anode', toModule: 'Arduino', toPin: 'D13', wireColor: 'amber', note: 'Visual heartbeat' },
      { fromModule: 'External Battery', fromPin: 'GND', toModule: 'Arduino', toPin: 'GND', wireColor: 'black', note: 'Common Ground (Mandatory!)' },
    ],
    codeLanguage: 'cpp',
    code: `// Modular Non-Blocking Starter Template — Fast & Reliable
const int SENSOR_PIN = A0;
const int ACTUATOR_PIN = 5;
const int LED_PIN = 13;

const int THRESHOLD = 500;
unsigned long lastSample = 0;

void setup() {
  Serial.begin(9600);
  pinMode(ACTUATOR_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
  Serial.println("System Initialized — Engineering Mode");
}

void loop() {
  unsigned long now = millis();
  if (now - lastSample >= 100) { // 10 Hz fast non-blocking loop
    lastSample = now;
    int val = analogRead(SENSOR_PIN);
    bool active = val > THRESHOLD;
    digitalWrite(ACTUATOR_PIN, active ? HIGH : LOW);
    digitalWrite(LED_PIN, active ? HIGH : LOW);
    Serial.println(val);
  }
}`,
    setupSteps: [
      'Test each sensor and actuator ONE BY ONE before combining everything (never wire 5 parts at once!).',
      'Verify raw readings in Serial Monitor (9600 baud) and tune THRESHOLD.',
      'Mount breadboard cleanly on cardboard/acrylic base and tape jumper wire bundles for strain relief.',
    ],
    optimizationTips: [
      'Replace every blocking delay() with millis() timers so buttons and sensors stay 100% responsive.',
      'Smooth noisy analog readings using a 5-sample moving average.',
    ],
    upgrades: [
      { level: 'v1 — Working Model', title: 'Core Sensor + Actuator', details: 'Clean reliable reaction to real-world input.' },
      { level: 'v2 — Polished Build', title: 'OLED + Enclosure + Safety Cutoff', details: 'Neat housing, live status display, and fault alerts.' },
      { level: 'v3 — Connected IoT', title: 'ESP32 Cloud Logging', details: 'Pushes live telemetry to phone dashboard / Google Sheets.' },
    ],
    dataStorage: 'Real-time state runs in microcontroller SRAM. Upgrade to EEPROM (offline last-50 logs), microSD card CSV, or ESP32 Wi-Fi -> Firebase/Google Sheets.',
    realLifeUses: [
      'Industrial automation & smart safety interlocks.',
      'Smart campus / home energy & resource saving systems.',
    ],
    projectBrief: `A practical, modular engineering prototype for "${cleanTitle}" built with non-blocking control logic, isolated actuator power, and low-cost replaceable components.`,
    vivaQA: [
      { question: 'Why did you avoid delay() in your loop?', answer: 'delay() freezes the CPU and ignores incoming sensors or emergency stops; millis() keeps the system multitasking cleanly.' },
      { question: 'How did you protect the microcontroller from power resets?', answer: 'We powered high-current loads from an external supply sharing a common ground with the controller.' },
    ],
  };
}

function getOwnedKeywords(ownedPartIds: string[]): Set<string> {
  const kws = new Set<string>();
  for (const part of COMMON_LAB_PARTS) {
    if (ownedPartIds.includes(part.id)) {
      part.keywords.forEach((k) => kws.add(k));
    }
  }
  return kws;
}

export function isComponentOwned(componentName: string, ownedPartIds: string[]): boolean {
  const lower = componentName.toLowerCase();
  const kws = getOwnedKeywords(ownedPartIds);
  for (const k of kws) {
    if (lower.includes(k)) return true;
  }
  return false;
}

function formatMissingSummary(bp: ProjectBlueprint, ownedPartIds: string[], lang: MentorLanguage): string {
  const missing = bp.components.filter((c) => c.category === 'core' && !isComponentOwned(c.name, ownedPartIds));
  const owned = bp.components.filter((c) => isComponentOwned(c.name, ownedPartIds));

  if (lang === 'hinglish') {
    const ownedTxt = owned.length > 0 ? owned.map((c) => `✅ ${c.name}`).join('\n') : 'Abhi Lab Inventory me kuch checked nahi hai (Sidebar me "My Lab Parts" tick kar sakte ho!).';
    const missTxt = missing.length > 0 ? missing.map((c) => `❌ ${c.name} (${c.qty}) — ${c.purpose}`).join('\n') : '🎉 Waah! Core parts tumhare paas already hain!';
    return `Tumhare paas jo hain:\n${ownedTxt}\n\nJo parts ghat rahe hain (Missing):\n${missTxt}`;
  }
  const ownedTxt = owned.length > 0 ? owned.map((c) => `✅ ${c.name}`).join('\n') : 'No parts checked in "My Lab Parts" yet.';
  const missTxt = missing.length > 0 ? missing.map((c) => `❌ ${c.name} (${c.qty}) — ${c.purpose}`).join('\n') : '🎉 You already own all core parts!';
  return `Already in your kit:\n${ownedTxt}\n\nMissing core parts:\n${missTxt}`;
}

function answerDirectEngineeringQuestion(q: string, bp: ProjectBlueprint, lang: MentorLanguage): string | null {
  if (q.includes('ultrasonic') || q.includes('hc-sr04')) {
    return lang === 'hinglish'
      ? `**HC-SR04 Ultrasonic Sensor Kaise Kaam Karta Hai:**\n• Yeh 40kHz sound wave bhejta hai aur echo wapas aane ka time naapta hai (` + '`Distance = (Time * 0.034) / 2`' + `).\n• **Pins:** VCC -> 5V, GND -> GND, TRIG -> Digital Pin (e.g. D9), ECHO -> Digital Pin (e.g. D10).\n• **Pro Tip:** ` + '`pulseIn(ECHO, HIGH, 20000)`' + ` timeout zaroor lagao warna board hang ho sakta hai.`
      : `**How HC-SR04 Works:**\n• Sends 40kHz sound pulses and measures echo time (` + '`Distance = (Time * 0.034) / 2`' + `).\n• **Pins:** VCC->5V, GND->GND, TRIG->D9, ECHO->D10. Always pass a 20000µs timeout to ` + '`pulseIn`' + `.`;
  }
  if (q.includes('relay')) {
    return lang === 'hinglish'
      ? `**5V Relay Module Guide:**\n• Relay ek electronic switch hai jo Arduino ke 5V signal se pump, fan ya bulb chalata hai.\n• **Active-LOW Trap:** Zyadatar 5V relays ` + '`LOW`' + ` dene par ON aur ` + '`HIGH`' + ` dene par OFF hote hain!\n• **Safety:** Pump/load ke liye alag battery lagao aur Relay ke COM + NO pins use karo.`
      : `**5V Relay Guide:**\n• Isolates high-current loads from Arduino pins. Note most modules are active-LOW (` + '`LOW`' + ` = ON). Always use external load power on COM/NO.`;
  }
  if (q.includes('servo') || q.includes('sg90')) {
    return lang === 'hinglish'
      ? `**SG90 Servo Motor Connection:**\n• Brown = GND, Red = +5V (alag battery ya strong 5V), Orange = PWM Pin (e.g. D9).\n• ` + '`#include <Servo.h>`' + ` lagake ` + '`myServo.write(90);`' + ` se 0–180° ghumao.\n• **Mistake Guard:** Servo atak raha ho toh Arduino USB se nahi, external 5V + Common GND se chalao.`
      : `**SG90 Servo Guide:**\n• Brown=GND, Red=+5V, Orange=PWM pin. Power externally with Common GND if it jitters or resets the MCU.`;
  }
  if (q.includes('esp32') || q.includes('wifi') || q.includes('wi-fi')) {
    return lang === 'hinglish'
      ? `**ESP32 & School Wi-Fi Tips:**\n• ESP32 ke pins **3.3V** hain — 5V sensor output seedha lagane se pin jal sakti hai (1k+2k voltage divider lagao).\n• **School Wi-Fi Trick:** Exhibition me school router block kare toh ` + '`WiFi.softAP("MyProject","12345678")`' + ` chalao aur phone se ` + '`192.168.4.1`' + ` kholo!`
      : `**ESP32 Tips:**\n• GPIO is strictly 3.3V tolerant. Use ` + '`WiFi.softAP()`' + ` at school exhibitions to avoid captive-portal/firewall blocks.`;
  }
  if (q.includes('error') || q.includes('reset') || q.includes('not working') || q.includes('kaam nahi') || q.includes('problem') || q.includes('hang') || q.includes('debug')) {
    return lang === 'hinglish'
      ? `**90% Student Errors ka Instant Fix Checklist:**\n• **Board Baar-Baar Reset Ho Raha Hai:** Motor/pump/servo Arduino 5V se mat chalao — alag battery + Common GND lagao.\n• **Upload Error:** Arduino IDE me sahi Board + COM Port select karo, aur upload ke waqt D0/D1 (RX/TX) wires nikal do.\n• **Button Apne Aap Dab Raha Hai:** ` + '`pinMode(btn, INPUT_PULLUP);`' + ` use karo.\n• **Code Freeze:** ` + '`delay()`' + ` hata ke ` + '`millis()`' + ` lagao (Code tab me ready hai!).`
      : `**Quick Debug Checklist:**\n• **Random resets:** Separate motor power + Common GND.\n• **Upload failed:** Check Board/Port and unplug D0/D1.\n• **Floating button:** Use ` + '`INPUT_PULLUP`' + `.\n• **Frozen loop:** Replace ` + '`delay()`' + ` with ` + '`millis()`' + `.`;
  }
  if (q.includes('delay') || q.includes('millis') || q.includes('fast') || q.includes('slow')) {
    return lang === 'hinglish'
      ? `**Project ko Fast kaise Banayein:**\n• ` + '`delay(2000)`' + ` CPU ko 2 second ke liye sula deta hai. ` + '`millis()`' + ` timer se sensors aur buttons bina ruke kaam karte hain.\n• Sensor noise hatane ke liye 5 readings ka average lo.\n• Current project **${bp.title}** ke liye non-blocking code **Code** section me ready hai!`
      : `**Making It Faster:**\n• Replace blocking ` + '`delay()`' + ` with ` + '`millis()`' + ` timers and average 5 sensor samples for smooth, glitch-free response.`;
  }
  return null;
}

export function generateOfflineMentorReply(
  thread: ProjectThread,
  userMessage: string,
  ownedPartIds: string[],
  lang: MentorLanguage
): MentorResponse {
  const q = userMessage.toLowerCase();
  const isFollowUp = Boolean(thread.blueprint) && thread.messages.length > 0;
  const detectedKey = detectBlueprintKey(userMessage);

  // Switch blueprint only if this is a fresh project or user clearly names a different project
  let bp: ProjectBlueprint;
  if (!isFollowUp || detectedKey !== 'custom') {
    bp = detectedKey === 'custom' ? buildCustomBlueprint(userMessage) : BLUEPRINTS[detectedKey];
  } else {
    bp = thread.blueprint!;
  }

  // Follow-up intent detection so conversation feels truly smart & tailored
  if (isFollowUp && detectedKey === 'custom') {
    const directAnswer = answerDirectEngineeringQuestion(q, bp, lang);
    if (directAnswer) {
      return {
        blueprint: bp,
        modeLabel: 'Built-in Engineer',
        reply: directAnswer,
      };
    }

    if (q.includes('miss') || q.includes('ghat') || q.includes('nahi') || q.includes('jugaad') || q.includes('substit') || q.includes('alternative')) {
      const subs = bp.substitutes
        .map((s) => `• Agar **${s.missingPart}** nahi hai -> Use **${s.useInstead}**\n  Kaise: ${s.howToAdapt}`)
        .join('\n\n');
      return {
        blueprint: bp,
        modeLabel: 'Built-in Engineer',
        reply:
          lang === 'hinglish'
            ? `Arre tension mat lo! Engineering ka pehla rule: "Jo part nahi hai, uska smart jugaad banao — bas magic smoke mat nikalna!" 😄\n\n${formatMissingSummary(bp, ownedPartIds, lang)}\n\n**Best Substitutes / Jugaad:**\n${subs}\n\nSide wale **Parts & Jugaad** tab me poori list aur safety warnings bhi update kar di hain!`
            : `No worries — real engineers adapt! Here is your exact missing-parts breakdown and verified substitutes:\n\n${formatMissingSummary(bp, ownedPartIds, lang)}\n\n**Smart Substitutes:**\n${subs}`,
      };
    }

    if (q.includes('code') || q.includes('fast') || q.includes('wire') || q.includes('connect') || q.includes('setup')) {
      const tips = bp.optimizationTips.map((t) => `• ${t}`).join('\n');
      return {
        blueprint: bp,
        modeLabel: 'Built-in Engineer',
        reply:
          lang === 'hinglish'
            ? `Chalo **${bp.title}** ka wiring + super-fast code samajhte hain! Ek classic galti jo 90% students karte hain: loop me \`delay(5000)\` daal dete hain aur phir sochte hain button kaam kyu nahi kar raha — isliye maine code me \`millis()\` non-blocking timer use kiya hai.\n\n**Fast & Reliable banane ke tips:**\n${tips}\n\nRight side me **Diagram & Wiring** aur **Code & Upgrades** tabs dekho — poora pin diagram aur copyable code ready hai!`
            : `Let's make **${bp.title}** rock-solid and fast! Notice we avoided blocking \`delay()\` calls and used \`millis()\` so your controller stays responsive.\n\n**Speed & Reliability Tips:**\n${tips}\n\nCheck the **Diagram & Wiring** and **Code & Upgrades** tabs on the right for the full diagram and code.`,
      };
    }

    if (q.includes('upgrade') || q.includes('data') || q.includes('viva') || q.includes('brief') || q.includes('real')) {
      const ups = bp.upgrades.map((u) => `• **${u.level} (${u.title})**: ${u.details}`).join('\n');
      const real = bp.realLifeUses.map((r) => `• ${r}`).join('\n');
      return {
        blueprint: bp,
        modeLabel: 'Built-in Engineer',
        reply:
          lang === 'hinglish'
            ? `Judge log sirf "blink LED" dekh ke impress nahi hote — jab tum **Data + Real-Life Use + Upgrade Roadmap** bologe tab full marks milenge! 💡\n\n**Data Kahan Store Hoga:**\n${bp.dataStorage}\n\n**Upgrade Roadmap:**\n${ups}\n\n**Real-Life Uses:**\n${real}\n\n**30-Second Brief:** "${bp.projectBrief}"\n\nUpar **Export PDF** dabake poori guide with Diagram image download bhi kar sakte ho!`
            : `Here is how to turn **${bp.title}** into a competition-winning presentation:\n\n**Where Data Lives:**\n${bp.dataStorage}\n\n**Upgrade Roadmap:**\n${ups}\n\n**Real-Life Applications:**\n${real}\n\n**Project Brief:** "${bp.projectBrief}"`,
      };
    }
  }

  // If first question is specifically about a component or debugging issue, answer directly!
  if (detectedKey === 'custom') {
    const directFirst = answerDirectEngineeringQuestion(q, bp, lang);
    if (directFirst) {
      return {
        blueprint: bp,
        modeLabel: 'Built-in Engineer',
        reply: directFirst,
      };
    }
  }

  // Fresh project full mentor response
  const addons = bp.components.filter((c) => c.category === 'addon').map((c) => c.name).join(', ');
  const firstSub = bp.substitutes[0];
  const reply =
    lang === 'hinglish'
      ? `Namaste Junior Engineer! 🛠️ **${bp.title}** ek zabardast practical idea hai — science fair judges ispe pakka rukenge.\n\nMainne right side ke **Project Blueprint Canvas** me poora engineering plan ready kar diya hai (Components, Jugaad Substitutes, SVG Wiring Diagram, Non-Blocking Code, Upgrades, aur PDF export!).\n\n**Quick Reality Check:**\n${formatMissingSummary(bp, ownedPartIds, lang)}\n\n**Kya Add Kar Sakte Ho:** ${addons || 'OLED display + status buzzer'}\n**Top Jugaad:** Agar *${firstSub.missingPart}* nahi mile, toh **${firstSub.useInstead}** use karo.\n**Magic Smoke Rule ⚠️:** ${bp.safetyWarnings[0]}\n\nAb batao: isme se kaunsa part tumhare paas nahi hai, ya main wiring / code / viva brief aur detail me samjhaun?`
      : `Hey Engineer! 🛠️ **${bp.title}** is a great, practical build.\n\nI've populated the **Project Blueprint Canvas** on the right with your full BOM, missing-parts check, substitutes, SVG wiring diagram, non-blocking \`millis()\` code, data flow, upgrades, and Viva Q&A.\n\n**Quick Parts Check:**\n${formatMissingSummary(bp, ownedPartIds, lang)}\n\n**Recommended Add-ons:** ${addons || 'OLED display + buzzer'}\n**Top Substitute:** Missing *${firstSub.missingPart}*? Use **${firstSub.useInstead}**.\n**Safety First ⚠️:** ${bp.safetyWarnings[0]}\n\nAsk me anything next — e.g. missing part workarounds, code explanation, or Viva pitch!`;

  return {
    reply,
    blueprint: bp,
    modeLabel: 'Built-in Engineer',
  };
}

export async function fetchLiveMentorReply(
  settings: AISettings,
  thread: ProjectThread,
  userMessage: string,
  ownedPartIds: string[]
): Promise<MentorResponse> {
  const ownedNames = COMMON_LAB_PARTS.filter((p) => ownedPartIds.includes(p.id))
    .map((p) => p.label)
    .join(', ') || 'None specified';

  const langRule =
    settings.language === 'hinglish'
      ? 'Reply in friendly, clear Hinglish (Hindi written in English script + technical English terms).'
      : 'Reply in clear, encouraging English.';

  const systemPrompt = `You are "JugaadLab Senior Engineer", a funny, encouraging, razor-sharp STEM, coding, and robotics mentor guiding school students.
${langRule}
Student's currently owned lab parts: [${ownedNames}].
Current project context: ${thread.blueprint ? thread.blueprint.title : 'New conversation / project discussion'}.

How to respond:
1. Answer the student's exact question clearly, concisely, and warmly — just like a helpful mentor in normal chat.
2. If the student is asking for a project build, hardware/software design, wiring, or modifying the project blueprint, cover:
   - Missing components vs owned parts & recommended add-ons
   - Practical low-cost substitutes if parts are missing
   - Exact pin wiring, non-blocking code (prefer millis() over delay()), setup steps & speed optimizations
   - Magic-smoke / brownout safety warnings
   - Where data is stored, upgrade roadmap (v1/v2/v3), real-life applications, and 30-sec Viva brief.
3. ONLY include the \`\`\`json ... \`\`\` blueprint block at the END when creating a new project blueprint or substantially updating an existing project blueprint. For quick concept questions, debugging help, or short follow-ups, skip the JSON block so your reply stays super fast!

JSON schema (only when creating/updating a blueprint):
{
  "title": string,
  "tagline": string,
  "difficulty": "Beginner" | "Intermediate" | "Advanced",
  "estimatedTime": string,
  "components": [{"id": string, "name": string, "qty": string, "purpose": string, "category": "core" | "addon", "estimatedCostInr": string}],
  "substitutes": [{"missingPart": string, "useInstead": string, "howToAdapt": string}],
  "safetyWarnings": [string],
  "diagramModules": [{"id": string, "label": string, "role": "input" | "mcu" | "output" | "power", "pins": [string]}],
  "wiring": [{"fromModule": string, "fromPin": string, "toModule": string, "toPin": string, "wireColor": "red" | "black" | "blue" | "green" | "amber", "note": string}],
  "codeLanguage": "cpp" | "python" | "javascript",
  "code": string,
  "setupSteps": [string],
  "optimizationTips": [string],
  "upgrades": [{"level": string, "title": string, "details": string}],
  "dataStorage": string,
  "realLifeUses": [string],
  "projectBrief": string,
  "vivaQA": [{"question": string, "answer": string}]
}`;

  const historyMsgs = thread.messages.slice(-6).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  let rawText = '';
  let resolvedProviderLabel = settings.provider.toUpperCase();

  if (settings.provider === 'proxy') {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemPrompt,
        history: historyMsgs,
        userMessage,
      }),
    });
    if (!res.ok) {
      let detail = `Server proxy unavailable (${res.status})`;
      try {
        const errData = await res.json();
        if (errData?.error) detail = errData.error;
      } catch {
        /* ignore non-JSON error body */
      }
      throw new Error(detail);
    }
    const data = await res.json();
    rawText = data?.text || '';
    resolvedProviderLabel = String(data?.provider || 'Cloud').toUpperCase();
    if (Array.isArray(data?.sources) && data.sources.length > 0) {
      const links = data.sources
        .slice(0, 3)
        .map((s: { title: string; uri: string }) => `• ${s.title}: ${s.uri}`)
        .join('\n');
      rawText = `${rawText}\n\n**Sources:**\n${links}`;
    }
  } else if (settings.provider === 'gemini') {
    const model = settings.model.trim() || 'gemini-2.0-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.apiKey.trim())}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [
          ...historyMsgs.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
          })),
          { role: 'user', parts: [{ text: userMessage }] },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Gemini API error (${res.status})`);
    const data = await res.json();
    rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } else {
    const endpoint =
      settings.provider === 'groq'
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : settings.provider === 'custom'
          ? settings.customEndpoint.trim()
          : 'https://api.openai.com/v1/chat/completions';
    const defaultModel = settings.provider === 'groq' ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: settings.model.trim() || defaultModel,
        messages: [
          { role: 'system', content: systemPrompt },
          ...historyMsgs,
          { role: 'user', content: userMessage },
        ],
        temperature: 0.5,
      }),
    });
    if (!res.ok) throw new Error(`AI API error (${res.status})`);
    const data = await res.json();
    rawText = data?.choices?.[0]?.message?.content || '';
  }

  // Extract optional JSON blueprint block cleanly
  const jsonMatch = rawText.match(/```json\s*([\s\S]*?)```/i);
  let parsedBp: ProjectBlueprint | null = null;
  let cleanReply = rawText;

  if (jsonMatch) {
    cleanReply = rawText.replace(jsonMatch[0], '').trim();
    try {
      const obj = JSON.parse(jsonMatch[1]);
      if (obj && obj.title && Array.isArray(obj.components)) {
        parsedBp = {
          ...buildCustomBlueprint(userMessage),
          ...obj,
        };
      }
    } catch {
      parsedBp = null;
    }
  }

  const fallback = generateOfflineMentorReply(thread, userMessage, ownedPartIds, settings.language);
  return {
    reply: cleanReply || fallback.reply,
    blueprint: parsedBp || thread.blueprint || null,
    modeLabel: `Live AI (${resolvedProviderLabel})`,
  };
}
