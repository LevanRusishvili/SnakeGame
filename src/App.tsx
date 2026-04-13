import { useEffect, useRef } from "react";

const GRID_SIZE = 20;
const BASE_SPEED = 6; //6 ჯერ წამში მოძრაობს გველი

type Direction = "RIGHT" | "LEFT" | "UP" | "DOWN";
type Position = { x: number; y: number };

const INITIAL_SNAKE: Position[] = [
  { x: 10, y: 10 },   //head
  { x: 9, y: 10 },    //body
  { x: 8, y: 10 },    //tail
];

const cloneSnake = () => INITIAL_SNAKE.map((s) => ({ ...s }));

const getOpposite = (d: Direction): Direction => {
  const map: Record<Direction, Direction> = {
    RIGHT: "LEFT",
    LEFT: "RIGHT",
    UP: "DOWN",
    DOWN: "UP",
  };

  return map[d];
};

const randomFood = (snake: Position[]): Position => {
  while (true) {
    const f = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };
    if (!snake.some((s) => s.x === f.x && s.y === f.y)) return f;    //თუ გველის ადგილას მოხვდა ისევ მოძებნოს
  }
};

// 🔊 simple sounds (no files needed)
const playEat = () => {
  const ctx = new AudioContext(); // 1. ქმნის ხმის კონტექსტს
  const o = ctx.createOscillator(); // 2. ქმნის ხმის ტალღის გენერატორს
  o.type = "square"; // 3. ირჩევს ტალღის ფორმას (square = მკვეთრი ხმა)
  o.frequency.value = 600; // 4. ადგენს სიხშირეს (600 Hz = მაღალი ხმა)
  o.connect(ctx.destination); // 5. აკავშირებს დინამიკთან
  o.start(); // 6. იწყებს ხმას
  o.stop(ctx.currentTime + 0.08); // 7. აჩერებს 0.08 წამში
};

const playGameOver = () => {
  const ctx = new AudioContext();
  const o = ctx.createOscillator();
  o.type = "sawtooth";
  o.frequency.value = 120;
  o.connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + 0.4);
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const snakeRef = useRef<Position[]>(cloneSnake());
  const foodRef = useRef<Position>(randomFood(INITIAL_SNAKE));
  const dirRef = useRef<Direction>("RIGHT");
  const inputQueueRef = useRef<Direction[]>([]);
  const lastTimeRef = useRef(0);
  const accumulatorRef = useRef(0);
  const speedRef = useRef(BASE_SPEED);
  const gameOverRef = useRef(false);
  const scoreRef = useRef(0);

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  const move = () => {
    if (gameOverRef.current) return;
    //  take next safe input
    const next = inputQueueRef.current.shift();
    if (next && getOpposite(next) !== dirRef.current) {
      dirRef.current = next;
    }

    const snake = snakeRef.current;
    const head = { ...snake[0] };

    if (dirRef.current === "RIGHT") head.x++;
    if (dirRef.current === "LEFT") head.x--;
    if (dirRef.current === "UP") head.y--;
    if (dirRef.current === "DOWN") head.y++;

    if (
      head.x < 0 ||
      head.y < 0 ||
      head.x >= GRID_SIZE ||
      head.y >= GRID_SIZE
    ) {
      gameOverRef.current = true;
      playGameOver();
      return;
    }

    if (snake.some((s) => s.x === head.x && s.y === head.y)) {
      gameOverRef.current = true;
      playGameOver();
      return;
    }

    snake.unshift(head);

    if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
      foodRef.current = randomFood(snake);
      speedRef.current += 0.3;
      scoreRef.current++;
      playEat();
    } else {
      snake.pop();
    }
  };

  const render = (alpha: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = Math.min(window.innerWidth, window.innerHeight) - 40;

    if (canvas.width !== size) {
      canvas.width = size;
      canvas.height = size;
    }

    const cell = size / GRID_SIZE;

    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, size, size);

    const snake = snakeRef.current;

    ctx.fillStyle = "#888";

    for (let i = 0; i < snake.length; i++) {
      const current = snake[i];
      const prev = snake[i + 1] || current;

      const x = lerp(prev.x, current.x, alpha);
      const y = lerp(prev.y, current.y, alpha);

      ctx.fillRect(x * cell, y * cell, cell - 2, cell - 2);
    }

    ctx.fillStyle = "#fff";
    ctx.fillRect(
      foodRef.current.x * cell,
      foodRef.current.y * cell,
      cell - 2,
      cell - 2,
    );

    ctx.strokeStyle = "#555";
    ctx.strokeRect(0, 0, size, size);

    ctx.fillStyle = "#fff";
    ctx.font = "16px monospace";
    ctx.textAlign = "left";
    ctx.fillText(`Score: ${scoreRef.current}`, 10, 20);

    if (gameOverRef.current) {
      ctx.textAlign = "center";
      ctx.font = "20px monospace";
      ctx.fillText("GAME OVER (SPACE)", size / 2, size / 2);
    }
  };

  const loop = (time: number) => {    //algorithm for smooth movement, interpolating between positions based on time and speed
    const delta = (time - lastTimeRef.current) / 1000;
    lastTimeRef.current = time;
    accumulatorRef.current += delta;
    const step = 1 / speedRef.current;

    while (accumulatorRef.current > step) {
      move();
      accumulatorRef.current -= step;
    }
    const alpha = accumulatorRef.current / step;
    render(alpha);
    requestAnimationFrame(loop);
  };

  useEffect(() => {
    requestAnimationFrame(loop);

    const handle = (e: KeyboardEvent) => {
      let d: Direction | null = null;

      if (e.key === "ArrowRight") d = "RIGHT";
      if (e.key === "ArrowLeft") d = "LEFT";
      if (e.key === "ArrowUp") d = "UP";
      if (e.key === "ArrowDown") d = "DOWN";

      if (d) {
        inputQueueRef.current.push(d);

        // limit queue size (anti spam bug fix)
        if (inputQueueRef.current.length > 2) {
          inputQueueRef.current.shift();
        }
      }

      if (e.code === "Space" && gameOverRef.current) {
        snakeRef.current = cloneSnake();
        foodRef.current = randomFood(INITIAL_SNAKE);

        dirRef.current = "RIGHT";
        inputQueueRef.current = [];

        speedRef.current = BASE_SPEED;
        scoreRef.current = 0;

        gameOverRef.current = false;
      }
    };

    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);

  return (
    <div className="w-screen h-screen flex items-center justify-center bg-black">
      <canvas
        ref={canvasRef}
        style={{
          border: "2px solid #444",
          borderRadius: "8px",
        }}
      />
    </div>
  );
}







