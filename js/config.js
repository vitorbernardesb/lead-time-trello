// ==========================================================================
//  Constantes de dominio: etapas do fluxo, marcos, niveis e metas padrao.
//  
//  Sem dependencias — e a base da qual todo o resto deriva.
// ==========================================================================

// Etapas com permanência menor que isto são fundidas na etapa anterior
// (mantém badge, seção do card e dashboard consistentes).
export var MIN_STAGE_MS = 600000;

// ─── NOMES DAS LISTAS DO BOARD ─
// Escritos UMA vez aqui. Os nomes têm emoji e precisam bater byte a byte com o
// Trello: um erro de digitação em outro arquivo quebraria uma métrica sem aviso.
export var LIST_PLANEJAMENTO       = 'Planejamento';
export var LIST_CAPTACAO           = 'Captação de Imagem 🎥';
export var LIST_URGENCIAS          = '🛑URGÊNCIAS🛑';
export var LIST_A_FAZER            = 'A fazer 👇';
export var LIST_EM_ANDAMENTO       = 'Em andamento 💪';
export var LIST_ALTERACOES         = 'Alterações ✏️';
export var LIST_ATRASOS            = '⚠️Atrasos⚠️';
export var LIST_REVISAO_INTERNA    = 'Revisão Interna 🔎';
export var LIST_REVISAO_EXTERNA    = 'Revisão Externa 🧐';
export var LIST_REVISOES_EM_ATRASO = 'Revisões em Atraso ⏰';
export var LIST_CONCLUIDO          = 'Concluído 🏆';

// Listas que não fazem parte do fluxo de produção (sem automações nem conformidade).
export var LISTAS_FORA_DO_FLUXO = [
  'Tarefas recorrentes - Vic 🫡',
  'Tarefas recorrentes - Carol💻',
  'Social Media 📲',
  '🤑💰Tráfego Pago💰🤑',
  'Informações 📣'
];

// ─── CAMPOS PERSONALIZADOS, OPÇÕES E ETIQUETAS DO BOARD ─
// Também precisam bater exatamente com o Trello.
export var FIELD_STATUS_CONFORMIDADE   = 'Status de conformidade';
export var FIELD_PRIORIDADE            = 'Prioridade';
export var FIELD_RETRABALHOS           = 'Retrabalhos';
export var OPT_CONFORMIDADE_COMPLETO   = 'Completo';
export var OPT_CONFORMIDADE_INCOMPLETO = 'Incompleto';
export var OPT_PRIORIDADE_ALTO         = 'ALTO';
export var LABEL_CAPTACAO_REALIZADA    = 'CAPTAÇÃO REALIZADA';

// Ordem do fluxo (usada em tabelas, funil e configuração de SLA).
export var FLOW_LISTS = [
  LIST_PLANEJAMENTO,
  LIST_CAPTACAO,
  LIST_URGENCIAS,
  LIST_A_FAZER,
  LIST_EM_ANDAMENTO,
  LIST_ALTERACOES,
  LIST_ATRASOS,
  LIST_REVISAO_INTERNA,
  LIST_REVISAO_EXTERNA,
  LIST_REVISOES_EM_ATRASO,
  LIST_CONCLUIDO
];

// Etapas em que o card está sendo produzido (fora do backlog e não concluído).
export var PRODUCAO_ATIVA = [
  LIST_CAPTACAO,
  LIST_URGENCIAS,
  LIST_A_FAZER,
  LIST_EM_ANDAMENTO,
  LIST_ALTERACOES,
  LIST_ATRASOS,
  LIST_REVISAO_INTERNA,
  LIST_REVISAO_EXTERNA,
  LIST_REVISOES_EM_ATRASO
];

// ─── TEMPO ATÉ PRIMEIRA ENTREGA (por Nível de Esforço) ─
export var EM_ANDAMENTO = LIST_EM_ANDAMENTO;
// "Entrega" = 1ª CHEGADA a um marco de entrega (revisão externa ou concluído).
// Usar a CHEGADA (e não a saída de Revisão Interna) evita parar o cronômetro em
// reprovações internas que voltam para retrabalho e captura cards que pulam a
// revisão interna. Ver computePrimeiraEntrega.
export var MARCOS_ENTREGA = [LIST_REVISAO_EXTERNA, LIST_CONCLUIDO];
// Etapas detalhadas no breakdown até a 1ª entrega. "Outras etapas" é um bucket
// catch-all (URGÊNCIAS, Captação, Atrasos, etc.) para que a soma do breakdown
// FECHE exatamente com o tempo total exibido — nada é descartado.
export var ETAPA_OUTRAS = 'Outras etapas';
export var ETAPAS_PRE_ENTREGA = [LIST_PLANEJAMENTO, LIST_A_FAZER, LIST_EM_ANDAMENTO, LIST_ALTERACOES, LIST_REVISAO_INTERNA, ETAPA_OUTRAS];
// Níveis de esforço esperados no custom field "Nível de Esforço".
export var NIVEIS_ESFORCO = ['BAIXO', 'MÉDIO', 'ALTO', 'MUITO ALTO'];
// Data de início do indicador: só entram cards CRIADOS a partir daqui (abertos E
// arquivados). Antes 30/06/2026; recuada para 04/05/2026 para considerar cards mais
// antigos. Também limita o fetch de arquivados (não puxa histórico anterior a esta data).
export var PRIMEIRA_ENTREGA_EPOCH = new Date('2026-05-04T00:00:00');

// Sentinela "sem SLA" (a etapa nunca gera alerta de prazo).
export var NO_SLA = 999;

// SLA padrão (dias úteis) por etapa, declarado POR NOME: reordenar FLOW_LISTS
// não troca o SLA de ninguém. DEFAULT_SLA é montado na ordem do fluxo, então a
// ordem das chaves (usada na tela de configuração) é a mesma de FLOW_LISTS.
var SLA_PADRAO_POR_ETAPA = {};
SLA_PADRAO_POR_ETAPA[LIST_PLANEJAMENTO]       = 2;
SLA_PADRAO_POR_ETAPA[LIST_CAPTACAO]           = 5;
SLA_PADRAO_POR_ETAPA[LIST_URGENCIAS]          = 1;
SLA_PADRAO_POR_ETAPA[LIST_A_FAZER]            = 3;
SLA_PADRAO_POR_ETAPA[LIST_EM_ANDAMENTO]       = 5;
SLA_PADRAO_POR_ETAPA[LIST_ALTERACOES]         = 2;
SLA_PADRAO_POR_ETAPA[LIST_ATRASOS]            = 2;
SLA_PADRAO_POR_ETAPA[LIST_REVISAO_INTERNA]    = 2;
SLA_PADRAO_POR_ETAPA[LIST_REVISAO_EXTERNA]    = 3;
SLA_PADRAO_POR_ETAPA[LIST_REVISOES_EM_ATRASO] = 2;
SLA_PADRAO_POR_ETAPA[LIST_CONCLUIDO]          = NO_SLA;

export var DEFAULT_SLA = {};
FLOW_LISTS.forEach(function(n) { DEFAULT_SLA[n] = SLA_PADRAO_POR_ETAPA[n]; });

export var DEFAULTS = {
  // meta_leadtime      = meta de AGING (dias úteis na etapa atual) — KPI antigo, mantido
  // meta_leadtime_real = meta de LEAD TIME real (atravessamento do fluxo até concluir) — KPI novo
  meta_prazo: 20, meta_rework: 120, meta_leadtime: 7, meta_leadtime_real: 15, meta_through: 12, meta_conformidade: 85,
  // peso3 = aging (era 20, dividido com o novo lead time real para não duplicar impacto)
  // peso6 = lead time real (novo)
  peso1: 30, peso2: 20, peso3: 10, peso4: 10, peso5: 20, peso6: 10,
  sla: DEFAULT_SLA
};

// Cor por nivel de esforco (compartilhada entre dashboard, paineis e MS Project).
export var COR_NIVEL = { 'BAIXO': '#2E9E5B', 'MÉDIO': '#F2B705', 'ALTO': '#E5484D', 'MUITO ALTO': '#B91C3C' };
