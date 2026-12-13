import SwaggerParser from '@apidevtools/swagger-parser';

// 外部参照は取得せず、リポジトリ内のAPI契約だけを検証する。
await SwaggerParser.validate('api/openapi.yaml', {
  resolve: { external: false },
});
