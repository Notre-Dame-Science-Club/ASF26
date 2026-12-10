class AppError extends Error {
  statusCode: number;
  // Stable machine-readable code, for example PORTAL_NOT_OPEN (optional).
  code?: string;

  constructor(message: string, statusCode: number, code?: string) {
    super(message);
    this.statusCode = statusCode;
    if (code !== undefined) {
      this.code = code;
    }
  }
}

export default AppError;
