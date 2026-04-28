/*
 * Object Scanner - Servo Controller
 * --------------------------------------------------
 * Listens on Serial @ 9600 baud and accepts:
 *   "A<angle>\n"   rotate to <angle> (0..180)
 *   "R\n"          reset to 0 degrees
 *
 * Wiring:
 *   Servo signal -> D9
 *   Servo VCC    -> external 5V (NOT the Arduino 5V if motor is loaded)
 *   Servo GND    -> common ground with Arduino
 *
 * Built-in LED blinks once per command for feedback.
 */

#include <Servo.h>

Servo myServo;
const int SERVO_PIN = 9;
const int LED_PIN   = LED_BUILTIN;

String buffer;

void blinkOnce() {
  digitalWrite(LED_PIN, HIGH);
  delay(60);
  digitalWrite(LED_PIN, LOW);
}

void setAngle(int angle) {
  angle = constrain(angle, 0, 180);
  myServo.write(angle);
  blinkOnce();
}

void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(9600);
  myServo.attach(SERVO_PIN);
  myServo.write(0);
}

void loop() {
  while (Serial.available() > 0) {
    char c = Serial.read();
    if (c == '\n' || c == '\r') {
      if (buffer.length() > 0) {
        char cmd = buffer.charAt(0);
        if (cmd == 'A') {
          int angle = buffer.substring(1).toInt();
          setAngle(angle);
        } else if (cmd == 'R') {
          setAngle(0);
        }
      }
      buffer = "";
    } else {
      buffer += c;
      if (buffer.length() > 16) buffer = "";  // overflow guard
    }
  }
}
