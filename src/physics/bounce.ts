const GRAVITY = -22;
const JUMP_VELOCITY = 6.2;
const RESTITUTION = 0.26;
const SPRING_K = 260;
const SPRING_C = 22;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Vertical bounce plus squash-and-stretch for the tasbeeh sphere.
 * Pure state so the same numbers can drive the WebGL scene and the CSS fallback.
 */
export class BouncePhysics {
  y = 0;
  vy = 0;
  squash = 0;
  squashVel = 0;
  spin = 0;
  spinVel = 0.18;
  flash = 0;

  jump(strength = 1): void {
    this.vy = JUMP_VELOCITY * strength;
    this.squash = -0.045 * strength;
    this.spinVel += 0.55 * strength;
    this.flash = 1;
  }

  update(dt: number): void {
    this.vy += GRAVITY * dt;
    this.y += this.vy * dt;

    if (this.y <= 0) {
      const impact = Math.abs(this.vy);
      this.y = 0;
      if (impact > 1.1) {
        this.vy = impact * RESTITUTION;
        this.squashVel = Math.min(5.5, impact * 0.42);
      } else {
        this.vy = 0;
      }
    }

    this.squashVel += (-SPRING_K * this.squash - SPRING_C * this.squashVel) * dt;
    this.squash = clamp(this.squash + this.squashVel * dt, -0.1, 0.22);

    this.spin += this.spinVel * dt;
    this.spinVel *= Math.max(0, 1 - 1.8 * dt);
    this.flash = Math.max(0, this.flash - dt * 3.4);
  }

  reset(): void {
    this.y = 0;
    this.vy = 0;
    this.squash = 0;
    this.squashVel = 0;
    this.spin = 0;
    this.spinVel = 0.18;
    this.flash = 0;
  }
}
