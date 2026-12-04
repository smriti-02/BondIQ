export class BondValidationError extends Error {
  public readonly code: string;
  public readonly field?: string;

  constructor(code: string, message: string, field?: string) {
    super(message);
    this.name = 'BondValidationError';
    this.code = code;
    this.field = field;
  }
}

export class NumericalConvergenceError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'NumericalConvergenceError';
    this.code = code;
  }
}
