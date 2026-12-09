import { config } from '../config';

export function App() {
  return (
    <main class="screen">
      <div class="logo" aria-hidden="true">{config.logoEmoji}</div>
      <h1>{config.title}</h1>
      <p>{config.texts.placeholder}</p>
    </main>
  );
}
