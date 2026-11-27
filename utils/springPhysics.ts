export class SpringScalar {
  public value: number;
  public velocity: number;
  public target: number;
  public stiffness: number;
  public damping: number;

  constructor(initial = 0, stiffness = 140, damping = 18) {
    this.value = initial;
    this.velocity = 0;
    this.target = initial;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  public impulse(deltaV: number): void {
    this.velocity += deltaV;
  }

  public step(dt: number): number {
    const clampedDt = Math.min(dt, 0.05);
    const force = (this.target - this.value) * this.stiffness;
    const dampForce = this.velocity * this.damping;
    const accel = force - dampForce;
    this.velocity += accel * clampedDt;
    this.value += this.velocity * clampedDt;
    return this.value;
  }
}

export class SpringVec3 {
  public x: SpringScalar;
  public y: SpringScalar;
  public z: SpringScalar;

  constructor(ix = 0, iy = 0, iz = 0, stiffness = 130, damping = 16) {
    this.x = new SpringScalar(ix, stiffness, damping);
    this.y = new SpringScalar(iy, stiffness, damping);
    this.z = new SpringScalar(iz, stiffness, damping);
  }

  public setTarget(tx: number, ty: number, tz: number): void {
    this.x.target = tx;
    this.y.target = ty;
    this.z.target = tz;
  }

  public impulse(ix: number, iy: number, iz: number): void {
    this.x.impulse(ix);
    this.y.impulse(iy);
    this.z.impulse(iz);
  }

  public step(dt: number): void {
    this.x.step(dt);
    this.y.step(dt);
    this.z.step(dt);
  }
}

export function expDamp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * Math.min(dt, 0.05)));
}
