export interface LabPart {
  id: string;
  label: string;
  keywords: string[];
}

export const COMMON_LAB_PARTS: LabPart[] = [
  { id: 'arduino-uno', label: 'Arduino Uno / Nano', keywords: ['arduino', 'uno', 'nano'] },
  { id: 'esp32', label: 'ESP32 / ESP8266 Wi-Fi', keywords: ['esp32', 'esp8266', 'nodemcu'] },
  { id: 'breadboard', label: 'Breadboard + Jumper Wires', keywords: ['breadboard', 'jumper'] },
  { id: 'ultrasonic', label: 'Ultrasonic Sensor (HC-SR04)', keywords: ['ultrasonic', 'hc-sr04'] },
  { id: 'ir-sensor', label: 'IR Proximity Sensor', keywords: ['ir sensor', 'infrared'] },
  { id: 'dht11', label: 'DHT11 / DHT22 Temp & Humidity', keywords: ['dht11', 'dht22', 'temperature'] },
  { id: 'soil-sensor', label: 'Soil Moisture Sensor', keywords: ['soil', 'moisture'] },
  { id: 'servo', label: 'Servo Motor (SG90)', keywords: ['servo', 'sg90'] },
  { id: 'dc-motor-l298n', label: 'DC Motors + L298N Driver', keywords: ['motor', 'l298n', 'chassis'] },
  { id: 'relay', label: '5V Relay Module', keywords: ['relay'] },
  { id: 'oled', label: '0.96" OLED Display (I2C)', keywords: ['oled', 'display', 'lcd'] },
  { id: 'buzzer', label: 'Active / Passive Buzzer', keywords: ['buzzer'] },
  { id: 'led-resistor', label: 'LEDs + 220Ω Resistors', keywords: ['led', 'resistor'] },
  { id: 'battery', label: 'Power Bank / Li-ion / 9V Battery', keywords: ['battery', 'power', 'li-ion'] },
  { id: 'flex-mpu', label: 'Flex Sensor / MPU6050', keywords: ['flex', 'mpu6050', 'gyro'] },
  { id: 'gas-mq135', label: 'MQ-135 / MQ-2 Air/Gas Sensor', keywords: ['mq135', 'mq2', 'gas', 'air'] },
];

export interface StarterProject {
  id: string;
  title: string;
  subtitle: string;
  prompt: string;
}

export const STARTER_PROJECTS: StarterProject[] = [
  {
    id: 'plant-water',
    title: 'Smart Plant Watering System',
    subtitle: 'Soil moisture + auto pump + dry-run safety',
    prompt:
      'Mujhe ek Smart Automatic Plant Watering project banana hai school science exhibition ke liye. Mere paas Arduino Uno, breadboard, LEDs aur buzzer hai, baaki parts batao kya ghat raha hai aur pump nahi mila toh kya jugaad karein?',
  },
  {
    id: 'sign-glove',
    title: 'Sign-to-Speech Smart Glove',
    subtitle: 'Flex sensors + Bluetooth/Audio assistive tech',
    prompt:
      'Main ek Sign-to-Speech assistive glove banana chahta hoon jo mute/deaf logon ki help kare. Iske components, flex sensor nahi mile toh alternative, code, wiring diagram aur real-life use batao.',
  },
  {
    id: 'blind-cap',
    title: 'Smart Ultrasonic Cap / Stick',
    subtitle: 'Obstacle distance alert for visually impaired',
    prompt:
      'Ek Smart Blind Stick / Cap banana hai ultrasonic sensor se jo obstacle aane par buzzer aur vibration alert de. Power, missing parts, code aur viva brief samjhao.',
  },
  {
    id: 'air-monitor',
    title: 'Classroom Air & Noise Monitor',
    subtitle: 'ESP32 + MQ-135 + live dashboard & alerts',
    prompt:
      'School classroom ke liye Air Quality & Noise Monitor banana hai ESP32 se. Data kahan store hoga, school Wi-Fi issue kaise solve karein, aur isko upgrade kaise karein?',
  },
];
