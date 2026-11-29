# Integração com o backend

O front já está completo (login, painel, avaliação e ranking). Toda a comunicação
com o servidor fica em `src/services/`:

| Arquivo                  | Papel                                                                 |
| ------------------------ | --------------------------------------------------------------------- |
| `types.ts`               | Tipos e a interface `Api` (o contrato que o backend precisa cumprir)  |
| `httpApi.ts`             | Implementação que chama os endpoints abaixo                           |
| `localApi.ts`            | Modo demonstração (localStorage). Só para testar o front              |
| `ranking.ts`             | Regra de cálculo do ranking — o backend deve reproduzir               |
| `api.ts`                 | Escolhe qual usar                                                     |

## Configuração

1. Copie `.env.example` para `.env`
2. Defina `VITE_API_URL` (ex.: `https://api.exemplo.com`)

Sem `VITE_API_URL`, o site roda em **modo demonstração**: tudo fica no navegador
(inseguro, só para testes). Com a variável definida, o front usa a API real.

## Autenticação

Dois tipos de login. Ambos devolvem uma `Session`; o front envia
`Authorization: Bearer <token>` nas rotas protegidas.

- `POST /auth/team` `{ "name": "Byte Force", "accessCode": "K7M2QX" }`
- `POST /auth/admin` `{ "username": "avaliador1", "password": "..." }`

```json
{ "role": "team",  "token": "...", "teamId": "t1", "teamName": "Byte Force", "leader": "Ana Souza" }
{ "role": "admin", "token": "...", "adminId": "a1", "name": "Avaliador 1" }
```

Erro de login: status 4xx com `{ "message": "Equipe ou código de acesso incorretos." }`
(a mensagem é exibida ao usuário). **Senhas e códigos devem ser guardados com hash.**
Os dois avaliadores são contas `admin`; ambos também cadastram equipes.

## Endpoints

| Método | Rota                          | Quem            | Corpo / resposta                                                   |
| ------ | ----------------------------- | --------------- | ------------------------------------------------------------------ |
| GET    | `/ranking`                    | **público**     | `RankingEntry[]` (sem login!)                                      |
| GET    | `/teams`                      | admin           | `Team[]`                                                           |
| POST   | `/teams`                      | admin           | `{ name, leader }` → `{ team, accessCode }` (código gerado pelo servidor, mostrado uma vez) |
| POST   | `/teams/:id/reset-code`       | admin           | → `{ accessCode }`                                                 |
| DELETE | `/teams/:id`                  | admin           | 204 (apaga também os envios da equipe)                             |
| POST   | `/submissions`                | equipe          | `{ challengeId, language, code, fileName? }` → `{ id }`            |
| GET    | `/submissions`                | admin           | `Submission[]` (com `grades`)                                      |
| PUT    | `/submissions/:id/grade`      | admin           | `{ score, comment }` → `Submission` atualizado                     |

Detalhes importantes:

- **A equipe de um envio vem do token**, nunca do corpo da requisição.
- `language`: `"C"` ou `"Java"`. `challengeId`: `soma-de-matrizes`, `sinal-mais-forte` ou `transferencia-maxima`.
- `PUT .../grade`: `score` de 0 a 10 (aceita decimais). Cada avaliador tem **uma** nota por envio; enviar de novo substitui a anterior. Guarde `evaluatorId` e `evaluatorName` da sessão.
- Nomes de equipe devem ser únicos (sem diferenciar maiúsculas). Erros: 4xx com `{ "message": "..." }`.
- Os tipos exatos (`Team`, `Submission`, `Grade`, `RankingEntry`) estão em `src/services/types.ts`.

## Regras do ranking (veja `src/services/ranking.ts`)

- Vale o **último envio** de cada equipe em cada desafio.
- Nota do desafio = **média das notas dos avaliadores** (até 2). Com 1 nota o envio aparece como "parcial".
- Total da equipe = **soma das médias** dos desafios. Todos os desafios têm o mesmo peso.
- Empate no total: quem enviou primeiro fica à frente.
- Top 3 (com total > 0) ganham os sapos ouro, prata e bronze.

## Tempo real

O front chama `subscribe()` e recarrega os dados quando algo muda. Em `httpApi.ts`
isso é feito por **polling a cada 4 segundos** (constante `POLL_MS`), o que já
funciona com os endpoints acima. Para atualização instantânea, troque o `subscribe`
por SSE ou WebSocket — nada mais precisa mudar.

## CORS

Libere a origem do front e os headers `Content-Type` e `Authorization`.
