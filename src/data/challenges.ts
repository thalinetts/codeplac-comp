export type Page = 'challenges' | 'ranking' | 'submit' | 'login' | 'admin'

export type Challenge = {
  id: string
  number: string
  title: string
  difficulty: 'Fácil' | 'Médio' | 'Avançado'
  description: string // resumo exibido no card
  input: string // exemplo de entrada
  output: string // exemplo de saída
  icon: 'matrix' | 'signal' | 'layers'
  statement: string // enunciado completo
  inputFormat: string
  outputFormat: string
  constraints: string[]
  notes?: string[]
}

export const challenges: Challenge[] = [
  {
    id: 'soma-de-matrizes',
    number: '01',
    title: 'Soma de Matrizes',
    difficulty: 'Fácil',
    description:
      'Some duas matrizes quadradas de mesma ordem e apresente a matriz resultante seguindo o formato especificado.',
    input: '2\n1 2\n3 4\n5 6\n7 8',
    output: '6 8\n10 12',
    icon: 'matrix',
    statement:
      'Dadas duas matrizes quadradas A e B de ordem N, calcule a matriz C = A + B, em que cada elemento C[i][j] é a soma de A[i][j] com B[i][j].',
    inputFormat:
      'A primeira linha contém o inteiro N. As N linhas seguintes descrevem a matriz A, cada uma com N inteiros separados por espaço. As N linhas seguintes descrevem a matriz B, no mesmo formato.',
    outputFormat:
      'Imprima a matriz C em N linhas, cada uma com N inteiros separados por um único espaço, sem espaço no final da linha.',
    constraints: ['1 ≤ N ≤ 100', '−1000 ≤ A[i][j], B[i][j] ≤ 1000', 'Tempo limite: 1 segundo'],
    notes: ['A entrada contém um único caso de teste.'],
  },
  {
    id: 'sinal-mais-forte',
    number: '02',
    title: 'Sinal Mais Forte',
    difficulty: 'Médio',
    description:
      'Dadas as medições de um sensor, encontre o trecho contínuo de maior soma e informe o valor dessa soma.',
    input: '9\n-2 1 -3 4 -1 2 1 -5 4',
    output: '6',
    icon: 'signal',
    statement:
      'Um sensor registrou N medições de um sinal, em ordem de tempo. Valores positivos reforçam o sinal e valores negativos o enfraquecem. Encontre o trecho contínuo (uma ou mais medições consecutivas) cuja soma seja a maior possível e informe essa soma.',
    inputFormat:
      'A primeira linha contém o inteiro N. A segunda linha contém N inteiros separados por espaço, as medições na ordem em que foram registradas.',
    outputFormat: 'Imprima um único inteiro: a maior soma entre todos os trechos contínuos possíveis.',
    constraints: ['1 ≤ N ≤ 100.000', '−10.000 ≤ cada medição ≤ 10.000', 'Tempo limite: 1 segundo'],
    notes: [
      'O trecho deve ter pelo menos uma medição: se todos os valores forem negativos, a resposta é o maior valor individual.',
      'No exemplo, o melhor trecho é 4 −1 2 1, com soma 6.',
      'Testar todos os trechos possíveis pode ser lento demais para N grande.',
    ],
  },
  {
    id: 'transferencia-maxima',
    number: '03',
    title: 'Transferência Máxima',
    difficulty: 'Avançado',
    description:
      'Escolha quais arquivos enviar por um link de capacidade limitada para maximizar a importância total, sem repetir arquivos.',
    input: '3 50\n10 60\n20 100\n30 120',
    output: '220',
    icon: 'layers',
    statement:
      'Um servidor precisa enviar arquivos por um link com capacidade total de W MB. Existem N arquivos, e o i-ésimo tem tamanho wi (em MB) e importância vi. Cada arquivo pode ser escolhido no máximo uma vez. Escolha o conjunto de arquivos cuja soma de tamanhos não ultrapasse W e cuja soma de importâncias seja a maior possível.',
    inputFormat:
      'A primeira linha contém os inteiros N e W. Cada uma das N linhas seguintes contém dois inteiros wi e vi: o tamanho e a importância do i-ésimo arquivo.',
    outputFormat: 'Imprima um único inteiro: a maior soma de importâncias que cabe no link.',
    constraints: [
      '1 ≤ N ≤ 100',
      '1 ≤ W ≤ 10.000',
      '1 ≤ wi ≤ 10.000',
      '1 ≤ vi ≤ 1.000.000',
      'Tempo limite: 1 segundo',
    ],
    notes: [
      'Se nenhum arquivo couber no link, a resposta é 0.',
      'No exemplo, a melhor escolha é o segundo e o terceiro arquivos (20 + 30 = 50 MB), com importância 100 + 120 = 220.',
      'Escolher sempre o arquivo com maior importância por MB nem sempre leva à melhor resposta.',
    ],
  },
]
