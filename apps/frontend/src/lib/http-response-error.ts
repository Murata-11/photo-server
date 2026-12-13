export class HttpResponseError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(
      body &&
        typeof body === 'object' &&
        'message' in body &&
        typeof body.message === 'string' &&
        body.message
        ? body.message
        : '通信に失敗しました。もう一度お試しください。',
    );
  }

  // Matches the existing application error envelope, not an upstream 503 page.
  get isApplicationResponse() {
    return (
      this.body !== null &&
      typeof this.body === 'object' &&
      'code' in this.body &&
      this.body.code === 'HTTP_' + this.status &&
      'requestId' in this.body &&
      typeof this.body.requestId === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        this.body.requestId,
      )
    );
  }
}
