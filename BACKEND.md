# Integração com o backend

O front está pronto para ser ligado a uma API. Toda a comunicação fica em
`src/services/submissions.ts` — nenhum outro arquivo precisa mudar.

## Configuração

1. Copie `.env.example` para `.env`
2. Defina `VITE_API_URL` (ex.: `https://api.exemplo.com`)

Sem `VITE_API_URL`, o envio é simulado (útil para desenvolver o front).

## Endpoint esperado

`POST {VITE_API_URL}/submissions` — `Content-Type: application/json`

```json
{
  "teamName": "Byte Force",
  "leaderName": "Maria Silva",
  "challengeId": "soma-de-matrizes",
  "language": "C",
  "code": "#include <stdio.h> ...",
  "fileName": "solucao.c"
}
```

| Campo         | Tipo                | Observação                                                          |
| ------------- | ------------------- | ------------------------------------------------------------------- |
| `teamName`    | string              | obrigatório                                                         |
| `leaderName`  | string              | obrigatório                                                         |
| `challengeId` | string              | `soma-de-matrizes`, `sinal-mais-forte` ou `transferencia-maxima`          |
| `language`    | `"C"` \| `"Java"`   |                                                                     |
| `code`        | string              | código-fonte completo (vindo do editor ou de upload .c/.java)       |
| `fileName`    | string (opcional)   | presente só quando houve upload                                     |

### Respostas

- **2xx** → sucesso. Pode devolver `{ "id": "..." }` (opcional).
- **4xx/5xx** → erro. Se o corpo for `{ "message": "texto" }`, o front mostra
  essa mensagem ao usuário; caso contrário mostra uma mensagem genérica.

### CORS

A API precisa liberar a origem do front (header `Access-Control-Allow-Origin`)
e o header `Content-Type`.

## Para mudar o contrato

Ajuste o tipo `SubmissionPayload` e a função `submitSolution` em
`src/services/submissions.ts`; o TypeScript apontará o que mais precisa mudar.
Os ids dos desafios estão em `src/data/challenges.ts`.
