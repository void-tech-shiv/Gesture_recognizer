# Gesture Recognizer | VisionPort

Standalone computer-vision lab inspired by the Google AI Edge MediaPipe Gesture Recognizer sample. Gesture recognition is the primary task; general object detection is optional.

Source and attribution: https://github.com/google-ai-edge/mediapipe-samples-web (Apache-2.0). MediaPipe models and runtime retain their respective upstream licenses.

## Start locally

Install Node.js 20 or newer (22 LTS recommended), then run `npm install` and `npm run dev`. Open the localhost address printed by Vite. The first start downloads the model assets; subsequent starts reuse them. Allow camera access. GPU mode attempts the MediaPipe GPU delegate and falls back to CPU on initialization failure. Optional NVIDIA telemetry requires a working `nvidia-smi` on the local machine; values describe the entire GPU, not this tab. No camera frames are uploaded.

`npm run build` builds the static application; `npm run preview` serves it locally with optional telemetry. A static host supports recognition but not the local telemetry endpoint. Camera access requires HTTPS or localhost.

## Validation

Run `npm test` for pure logic tests. Physical webcam, GPU delegate, and model accuracy require manual testing on the target machine.
