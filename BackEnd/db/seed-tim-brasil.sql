-- ============================================================
-- LeanAI Seed: TIM Brasil — Telecom Product Innovation
-- Cenário completo: Ideias → Aprovação Final
-- ============================================================

BEGIN;

-- ============================================================
-- 1. LIMPAR DADOS EXISTENTES (preservar schema e roles default)
-- ============================================================
DELETE FROM ai_feedback;
DELETE FROM ai_findings;
DELETE FROM ai_assessments;
DELETE FROM participations;
DELETE FROM initiatives;
DELETE FROM decisions;
DELETE FROM approvals;
DELETE FROM artifacts;
DELETE FROM epics;
DELETE FROM group_members;
DELETE FROM service_resource_mappings;
DELETE FROM resource_access_logs;
DELETE FROM registered_services;
DELETE FROM registered_resources;
DELETE FROM api_keys;
DELETE FROM user_roles;
DELETE FROM users;
DELETE FROM roles;
DELETE FROM teams;
DELETE FROM taxonomy_items;
DELETE FROM workflow_transitions;
DELETE FROM workflow_stage_artifacts;
DELETE FROM compliance_rules;
DELETE FROM skills;
DELETE FROM skill_types;
DELETE FROM capabilities;
DELETE FROM knowledge_items;
DELETE FROM knowledge_documents;

-- ============================================================
-- 2. USUÁRIOS E ROLES
-- ============================================================

-- Roles do sistema + Telecom
INSERT INTO roles (id, name, permissions) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'SUPER_ADMIN',         ARRAY['*']),
  ('a0000000-0000-0000-0000-000000000002', 'ADMIN',               ARRAY['users:write','governance:write','resources:write','workflow:write','insights:read','dashboard:read','system:read']),
  ('a0000000-0000-0000-0000-000000000010', 'PRODUCT_MANAGER',     ARRAY['epics:write','governance:write','insights:read','dashboard:read']),
  ('a0000000-0000-0000-0000-000000000011', 'MARKETING_MANAGER',   ARRAY['epics:write','insights:read','dashboard:read']),
  ('a0000000-0000-0000-0000-000000000012', 'FINANCE_ANALYST',     ARRAY['governance:write','insights:read','dashboard:read']),
  ('a0000000-0000-0000-0000-000000000013', 'REGULATORY_ANALYST',  ARRAY['governance:write','insights:read','dashboard:read']),
  ('a0000000-0000-0000-0000-000000000014', 'TECH_ARCHITECT',      ARRAY['epics:write','resources:write','insights:read','dashboard:read']),
  ('a0000000-0000-0000-0000-000000000015', 'EXECUTIVE_APPROVER',  ARRAY['governance:write','insights:read','dashboard:read']),
  ('a0000000-0000-0000-0000-000000000016', 'CONTRIBUTOR',         ARRAY['epics:read','dashboard:read']),
  ('a0000000-0000-0000-0000-000000000017', 'VIEWER',              ARRAY['dashboard:read']);

-- Senha para todos: "tim2024!" (scrypt hash)
-- Hash gerado com o mesmo algoritmo do backend
INSERT INTO users (id, name, email, password_hash, status) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'Carolina Medeiros',   'carolina.medeiros@tim.com.br',   'cd83226183976b2161453f99bce4518af5c57a01b933b2dba30347cde7269f95:bc2ecf300c8a21c74b5697c2341a8867dfb1343a216392c58f41dc6e564cde9e8ebfccbf61124f4e355ea596de08d28b10345121495f5fd0416799d95c282969', 'ACTIVE'),
  ('b0000000-0000-0000-0000-000000000002', 'Rafael Oliveira',     'rafael.oliveira@tim.com.br',     'cd83226183976b2161453f99bce4518af5c57a01b933b2dba30347cde7269f95:bc2ecf300c8a21c74b5697c2341a8867dfb1343a216392c58f41dc6e564cde9e8ebfccbf61124f4e355ea596de08d28b10345121495f5fd0416799d95c282969', 'ACTIVE'),
  ('b0000000-0000-0000-0000-000000000003', 'Fernanda Costa',      'fernanda.costa@tim.com.br',      'cd83226183976b2161453f99bce4518af5c57a01b933b2dba30347cde7269f95:bc2ecf300c8a21c74b5697c2341a8867dfb1343a216392c58f41dc6e564cde9e8ebfccbf61124f4e355ea596de08d28b10345121495f5fd0416799d95c282969', 'ACTIVE'),
  ('b0000000-0000-0000-0000-000000000004', 'Lucas Barbosa',       'lucas.barbosa@tim.com.br',       'cd83226183976b2161453f99bce4518af5c57a01b933b2dba30347cde7269f95:bc2ecf300c8a21c74b5697c2341a8867dfb1343a216392c58f41dc6e564cde9e8ebfccbf61124f4e355ea596de08d28b10345121495f5fd0416799d95c282969', 'ACTIVE'),
  ('b0000000-0000-0000-0000-000000000005', 'Juliana Santos',      'juliana.santos@tim.com.br',      'cd83226183976b2161453f99bce4518af5c57a01b933b2dba30347cde7269f95:bc2ecf300c8a21c74b5697c2341a8867dfb1343a216392c58f41dc6e564cde9e8ebfccbf61124f4e355ea596de08d28b10345121495f5fd0416799d95c282969', 'ACTIVE'),
  ('b0000000-0000-0000-0000-000000000006', 'André Pereira',       'andre.pereira@tim.com.br',       'cd83226183976b2161453f99bce4518af5c57a01b933b2dba30347cde7269f95:bc2ecf300c8a21c74b5697c2341a8867dfb1343a216392c58f41dc6e564cde9e8ebfccbf61124f4e355ea596de08d28b10345121495f5fd0416799d95c282969', 'ACTIVE'),
  ('b0000000-0000-0000-0000-000000000007', 'Mariana Silva',       'mariana.silva@tim.com.br',       'cd83226183976b2161453f99bce4518af5c57a01b933b2dba30347cde7269f95:bc2ecf300c8a21c74b5697c2341a8867dfb1343a216392c58f41dc6e564cde9e8ebfccbf61124f4e355ea596de08d28b10345121495f5fd0416799d95c282969', 'ACTIVE'),
  ('b0000000-0000-0000-0000-000000000008', 'Pedro Almeida',       'pedro.almeida@tim.com.br',       'cd83226183976b2161453f99bce4518af5c57a01b933b2dba30347cde7269f95:bc2ecf300c8a21c74b5697c2341a8867dfb1343a216392c58f41dc6e564cde9e8ebfccbf61124f4e355ea596de08d28b10345121495f5fd0416799d95c282969', 'ACTIVE'),
  ('b0000000-0000-0000-0000-000000000009', 'Isabela Rodrigues',   'isabela.rodrigues@tim.com.br',   'cd83226183976b2161453f99bce4518af5c57a01b933b2dba30347cde7269f95:bc2ecf300c8a21c74b5697c2341a8867dfb1343a216392c58f41dc6e564cde9e8ebfccbf61124f4e355ea596de08d28b10345121495f5fd0416799d95c282969', 'ACTIVE'),
  ('b0000000-0000-0000-0000-000000000010', 'Gustavo Ferreira',    'gustavo.ferreira@tim.com.br',    'cd83226183976b2161453f99bce4518af5c57a01b933b2dba30347cde7269f95:bc2ecf300c8a21c74b5697c2341a8867dfb1343a216392c58f41dc6e564cde9e8ebfccbf61124f4e355ea596de08d28b10345121495f5fd0416799d95c282969', 'ACTIVE')
ON CONFLICT (email) DO NOTHING;

-- Associar roles
-- Carolina = Product Manager, Rafael = Marketing Manager, Fernanda = Finance Analyst
-- Lucas = Regulatory Analyst, Juliana = Tech Architect, André = Executive Approver
-- Mariana = Contributor, Pedro = Contributor, Isabela = Product Manager, Gustavo = Viewer
INSERT INTO user_roles (user_id, role_id) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000010'),
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000011'),
  ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000012'),
  ('b0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000013'),
  ('b0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000014'),
  ('b0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000015'),
  ('b0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000016'),
  ('b0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000016'),
  ('b0000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000010'),
  ('b0000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000017')
ON CONFLICT DO NOTHING;

-- ============================================================
-- 3. TIMES (cobrindo todas as áreas de Telecom)
-- ============================================================
INSERT INTO teams (id, name, department) VALUES
  ('c0000000-0000-0000-0000-000000000001', 'Produtos Digitais',          'Produto'),
  ('c0000000-0000-0000-0000-000000000002', 'Engenharia de Rede',         'Tecnologia'),
  ('c0000000-0000-0000-0000-000000000003', 'Plataformas & TI',           'Tecnologia'),
  ('c0000000-0000-0000-0000-000000000004', 'Marketing & Growth',         'Comercial'),
  ('c0000000-0000-0000-0000-000000000005', 'Inteligência de Mercado',    'Comercial'),
  ('c0000000-0000-0000-0000-000000000006', 'Finanças Corporativas',      'Finanças'),
  ('c0000000-0000-0000-0000-000000000007', 'Regulatório & Compliance',   'Jurídico'),
  ('c0000000-0000-0000-0000-000000000008', 'Customer Experience',        'Operações'),
  ('c0000000-0000-0000-0000-000000000009', 'Segurança da Informação',    'Tecnologia'),
  ('c0000000-0000-0000-0000-000000000010', 'Data Science & AI',          'Tecnologia'),
  ('c0000000-0000-0000-0000-000000000011', 'Estratégia Corporativa',     'Diretoria'),
  ('c0000000-0000-0000-0000-000000000012', 'Operações de Rede',          'Operações');

-- ============================================================
-- 4. TAXONOMIA — Contexto Telecom TIM Brasil
-- ============================================================
INSERT INTO taxonomy_items (id, type, name, description, parent_id) VALUES
  -- Domínios
  ('d0000000-0000-0000-0000-000000000001', 'domain', 'Conectividade',     'Serviços de rede, 5G, fibra óptica', NULL),
  ('d0000000-0000-0000-0000-000000000002', 'domain', 'Produtos Digitais', 'Apps, plataformas digitais, conteúdo', NULL),
  ('d0000000-0000-0000-0000-000000000003', 'domain', 'IoT & M2M',        'Internet das Coisas, Machine-to-Machine', NULL),
  ('d0000000-0000-0000-0000-000000000004', 'domain', 'B2B Solutions',     'Soluções corporativas e enterprise', NULL),
  ('d0000000-0000-0000-0000-000000000005', 'domain', 'Fintech',           'Pagamentos móveis, crédito digital', NULL),

  -- Categorias
  ('d0000000-0000-0000-0000-000000000010', 'category', '5G & Redes Avançadas',  'Produtos baseados em 5G standalone e NSA', NULL),
  ('d0000000-0000-0000-0000-000000000011', 'category', 'Streaming & Conteúdo',  'Parcerias de conteúdo, plataformas próprias', NULL),
  ('d0000000-0000-0000-0000-000000000012', 'category', 'Cloud & Edge',          'Serviços de nuvem e computação de borda', NULL),
  ('d0000000-0000-0000-0000-000000000013', 'category', 'Segurança Digital',     'Proteção, antivírus, gestão de identidade', NULL),
  ('d0000000-0000-0000-0000-000000000014', 'category', 'Mobilidade Urbana',     'Transporte conectado, cidades inteligentes', NULL),

  -- Mercados
  ('d0000000-0000-0000-0000-000000000020', 'market', 'Pessoa Física',            'Consumidores B2C', NULL),
  ('d0000000-0000-0000-0000-000000000021', 'market', 'PME',                      'Pequenas e Médias Empresas', NULL),
  ('d0000000-0000-0000-0000-000000000022', 'market', 'Enterprise',               'Grandes Corporações', NULL),
  ('d0000000-0000-0000-0000-000000000023', 'market', 'Governo & Setor Público',  'Governo federal, estadual, municipal', NULL),
  ('d0000000-0000-0000-0000-000000000024', 'market', 'Agronegócio',              'Agro conectado, fazendas inteligentes', NULL),

  -- Regulações
  ('d0000000-0000-0000-0000-000000000030', 'regulation', 'LGPD',            'Lei Geral de Proteção de Dados', NULL),
  ('d0000000-0000-0000-0000-000000000031', 'regulation', 'ANATEL',          'Regulamentação da Agência Nacional de Telecomunicações', NULL),
  ('d0000000-0000-0000-0000-000000000032', 'regulation', 'Marco Civil',     'Marco Civil da Internet', NULL),
  ('d0000000-0000-0000-0000-000000000033', 'regulation', 'BACEN',           'Regulação do Banco Central para Fintech', NULL),
  ('d0000000-0000-0000-0000-000000000034', 'regulation', 'Lei do SAC',      'Regulamentação de atendimento ao consumidor', NULL),

  -- Tipos de Risco
  ('d0000000-0000-0000-0000-000000000040', 'risk_type', 'Risco Regulatório',     'Não conformidade com ANATEL/LGPD', NULL),
  ('d0000000-0000-0000-0000-000000000041', 'risk_type', 'Risco de Mercado',      'Concorrência, adoção do consumidor', NULL),
  ('d0000000-0000-0000-0000-000000000042', 'risk_type', 'Risco Tecnológico',     'Maturidade da tecnologia, integração', NULL),
  ('d0000000-0000-0000-0000-000000000043', 'risk_type', 'Risco Financeiro',      'ROI, capex, opex', NULL),
  ('d0000000-0000-0000-0000-000000000044', 'risk_type', 'Risco Operacional',     'Capacidade de entrega, SLA', NULL),

  -- Unidades de Negócio
  ('d0000000-0000-0000-0000-000000000050', 'business_unit', 'TIM Pré-pago',     'Segmento pré-pago e controle', NULL),
  ('d0000000-0000-0000-0000-000000000051', 'business_unit', 'TIM Pós-pago',     'Segmento pós-pago e Black', NULL),
  ('d0000000-0000-0000-0000-000000000052', 'business_unit', 'TIM Live',         'Banda larga fixa e fibra', NULL),
  ('d0000000-0000-0000-0000-000000000053', 'business_unit', 'TIM Empresas',     'Soluções B2B', NULL),
  ('d0000000-0000-0000-0000-000000000054', 'business_unit', 'TIM IoT',          'Plataforma IoT e conectividade M2M', NULL),

  -- Tags
  ('d0000000-0000-0000-0000-000000000060', 'tag', '5G',            'Produtos e serviços 5G', NULL),
  ('d0000000-0000-0000-0000-000000000061', 'tag', 'IA',            'Inteligência Artificial aplicada', NULL),
  ('d0000000-0000-0000-0000-000000000062', 'tag', 'sustentável',   'Iniciativas de sustentabilidade', NULL),
  ('d0000000-0000-0000-0000-000000000063', 'tag', 'high-priority', 'Prioridade estratégica alta', NULL),
  ('d0000000-0000-0000-0000-000000000064', 'tag', 'inovação',      'Inovação e diferenciação', NULL),
  ('d0000000-0000-0000-0000-000000000065', 'tag', 'receita-nova',  'Nova linha de receita', NULL)
ON CONFLICT (type, name) DO NOTHING;

-- ============================================================
-- 5. WORKFLOW — Transições e Artefatos por Estágio
-- ============================================================
DELETE FROM workflow_transitions;
INSERT INTO workflow_transitions (id, from_stage, to_stage, condition, auto) VALUES
  ('e0000000-0000-0000-0000-000000000001', 'IDEA',           'STRUCTURE',       'Ideia registrada com descrição e problema do cliente', false),
  ('e0000000-0000-0000-0000-000000000002', 'STRUCTURE',      'AI_ANALYSIS',     'Oportunidade de mercado e problema do cliente definidos', true),
  ('e0000000-0000-0000-0000-000000000003', 'AI_ANALYSIS',    'BUSINESS_CASE',   'Score de viabilidade >= 50', true),
  ('e0000000-0000-0000-0000-000000000004', 'BUSINESS_CASE',  'GOVERNANCE',      'Business case gerado com projeção financeira', false),
  ('e0000000-0000-0000-0000-000000000005', 'GOVERNANCE',     'DECISION',        'Aprovações de Regulatório e Finanças obtidas', false),
  ('e0000000-0000-0000-0000-000000000006', 'DECISION',       'INITIATIVE_BOARD','Decisão executiva aprovada', true);

DELETE FROM workflow_stage_artifacts;
INSERT INTO workflow_stage_artifacts (id, stage, artifact_type, required, description) VALUES
  ('e1000000-0000-0000-0000-000000000001', 'STRUCTURE',      'MARKET_ANALYSIS',   true,  'Análise do mercado de telecomunicações e posicionamento competitivo'),
  ('e1000000-0000-0000-0000-000000000002', 'AI_ANALYSIS',    'RISK_ASSESSMENT',   true,  'Avaliação de riscos regulatórios (ANATEL), tecnológicos e financeiros'),
  ('e1000000-0000-0000-0000-000000000003', 'BUSINESS_CASE',  'FINANCIAL_MODEL',   true,  'Modelo financeiro com projeção de receita, CAPEX e OPEX'),
  ('e1000000-0000-0000-0000-000000000004', 'BUSINESS_CASE',  'BUSINESS_CASE',     true,  'Business case completo com análise de mercado e viabilidade'),
  ('e1000000-0000-0000-0000-000000000005', 'GOVERNANCE',     'RISK_ASSESSMENT',   true,  'Parecer de compliance LGPD e regulatório ANATEL'),
  ('e1000000-0000-0000-0000-000000000006', 'GOVERNANCE',     'FINANCIAL_MODEL',   true,  'Validação financeira com parecer da diretoria de finanças');

-- ============================================================
-- 6. GATE POLICIES — Governança por Estágio
-- ============================================================
DELETE FROM gate_policies;
INSERT INTO gate_policies (id, stage, is_enabled, min_maturity_score, required_approval_departments, require_assessment, require_business_case_artifacts, require_executive_decision) VALUES
  ('f0000000-0000-0000-0000-000000000001', 'AI_ANALYSIS',      true, 0,    '{}',                            false, false, false),
  ('f0000000-0000-0000-0000-000000000002', 'BUSINESS_CASE',    true, 50,   '{}',                            true,  false, false),
  ('f0000000-0000-0000-0000-000000000003', 'GOVERNANCE',       true, 60,   '{REGULATORY,FINANCIAL}',        true,  true,  false),
  ('f0000000-0000-0000-0000-000000000004', 'DECISION',         true, 65,   '{REGULATORY,FINANCIAL}',        true,  true,  false),
  ('f0000000-0000-0000-0000-000000000005', 'INITIATIVE_BOARD', true, 70,   '{REGULATORY,FINANCIAL,PRODUCT}',true,  true,  true);

-- ============================================================
-- 7. COMPLIANCE RULES — Regras para Telecom
-- ============================================================
DELETE FROM compliance_rules;
INSERT INTO compliance_rules (id, name, description, severity, enabled) VALUES
  ('f1000000-0000-0000-0000-000000000001', 'Conformidade LGPD',                    'Todo produto que manipula dados pessoais deve ter DPO aprovação e DPIA realizado',                            'CRITICAL', true),
  ('f1000000-0000-0000-0000-000000000002', 'Homologação ANATEL',                   'Equipamentos e serviços de telecomunicação requerem homologação prévia na ANATEL',                          'HIGH',     true),
  ('f1000000-0000-0000-0000-000000000003', 'Política de Preços ANATEL',            'Reajustes e novos planos devem seguir regras de transparência e notificação da ANATEL',                     'HIGH',     true),
  ('f1000000-0000-0000-0000-000000000004', 'Segurança de Infraestrutura Crítica',  'Novos serviços de rede devem passar por avaliação de segurança cibernética',                                'CRITICAL', true),
  ('f1000000-0000-0000-0000-000000000005', 'Análise de Impacto Ambiental',         'Expansão de infraestrutura requer licenciamento ambiental',                                                  'MEDIUM',   true),
  ('f1000000-0000-0000-0000-000000000006', 'Marco Civil da Internet',              'Serviços de internet devem respeitar neutralidade de rede e privacidade',                                    'HIGH',     true),
  ('f1000000-0000-0000-0000-000000000007', 'Regulação BACEN para Fintech',         'Produtos financeiros móveis requerem autorização do Banco Central',                                          'CRITICAL', true),
  ('f1000000-0000-0000-0000-000000000008', 'Acessibilidade Digital',               'Produtos digitais devem cumprir requisitos de acessibilidade (Lei 13.146)',                                  'MEDIUM',   true);

-- ============================================================
-- 8. SKILLS & CAPABILITIES — AI para Telecom
-- ============================================================
INSERT INTO skill_types (id, name, description) VALUES
  ('f2000000-0000-0000-0000-000000000001', 'TELECOM_ANALYSIS',  'Análise específica de telecomunicações'),
  ('f2000000-0000-0000-0000-000000000002', 'MARKET_INTEL',      'Inteligência de mercado e concorrência'),
  ('f2000000-0000-0000-0000-000000000003', 'RISK_SCORING',      'Pontuação e classificação de riscos'),
  ('f2000000-0000-0000-0000-000000000004', 'NLP',               'Processamento de linguagem natural'),
  ('f2000000-0000-0000-0000-000000000005', 'REASONING',         'Raciocínio e análise estratégica')
ON CONFLICT (name) DO NOTHING;

INSERT INTO skills (id, name, type, description, input_schema, output_schema, policies) VALUES
  ('f3000000-0000-0000-0000-000000000001', 'Analisador de Viabilidade Telecom',    'TELECOM_ANALYSIS', 'Avalia viabilidade técnica e comercial de produtos de telecomunicações considerando infraestrutura 5G, cobertura e capacidade de rede',
    '{"type":"object","properties":{"epicId":{"type":"string"}}}', '{"type":"object","properties":{"score":{"type":"number"},"findings":{"type":"array"}}}', '{"maxTokens": 4000}'),
  ('f3000000-0000-0000-0000-000000000002', 'Classificador de Risco Regulatório',   'RISK_SCORING',     'Classifica riscos regulatórios ANATEL, LGPD e Marco Civil para novos produtos de telecomunicações',
    '{"type":"object","properties":{"description":{"type":"string"},"market":{"type":"string"}}}', '{"type":"object","properties":{"riskLevel":{"type":"string"},"regulations":{"type":"array"}}}', '{"maxTokens": 2000}'),
  ('f3000000-0000-0000-0000-000000000003', 'Analisador de Concorrência',           'MARKET_INTEL',     'Compara posicionamento com Vivo, Claro e Oi analisando preço, cobertura e diferenciação',
    '{"type":"object","properties":{"product":{"type":"string"},"market":{"type":"string"}}}', '{"type":"object","properties":{"competitors":{"type":"array"},"positioning":{"type":"string"}}}', '{"maxTokens": 3000}'),
  ('f3000000-0000-0000-0000-000000000004', 'Gerador de Business Case',             'REASONING',        'Gera business case completo com projeção de receita, market share e análise de payback para telecom',
    '{"type":"object","properties":{"epicId":{"type":"string"}}}', '{"type":"object","properties":{"artifacts":{"type":"array"}}}', '{"maxTokens": 5000}'),
  ('f3000000-0000-0000-0000-000000000005', 'Sumarizador de Documentos Regulatórios','NLP',             'Sumariza e extrai requisitos de documentos regulatórios da ANATEL e órgãos reguladores',
    '{"type":"object","properties":{"document":{"type":"string"}}}', '{"type":"object","properties":{"summary":{"type":"string"},"requirements":{"type":"array"}}}', '{"maxTokens": 3000}')
ON CONFLICT (name) DO NOTHING;

INSERT INTO capabilities (id, name, description, input_schema, output_schema) VALUES
  ('f4000000-0000-0000-0000-000000000001', 'Avaliação de Epic Telecom',     'Análise completa de viabilidade de um epic de produto de telecomunicações, incluindo aspectos técnicos de rede, mercado, regulatório e financeiro',
    '{"type":"object","properties":{"epicId":{"type":"string"}}}', '{"type":"object","properties":{"score":{"type":"number"},"summary":{"type":"string"},"findings":{"type":"array"},"recommendations":{"type":"array"}}}'),
  ('f4000000-0000-0000-0000-000000000002', 'Geração de Business Case',      'Geração automática de business case com modelo financeiro, análise competitiva e projeção de market share',
    '{"type":"object","properties":{"epicId":{"type":"string"}}}', '{"type":"object","properties":{"artifacts":{"type":"array"}}}'),
  ('f4000000-0000-0000-0000-000000000003', 'Análise de Concorrência',       'Análise competitiva detalhada comparando com Vivo, Claro e Oi em termos de oferta, preço e cobertura',
    '{"type":"object","properties":{"market":{"type":"string"},"productType":{"type":"string"}}}', '{"type":"object","properties":{"analysis":{"type":"object"}}}')
ON CONFLICT (name) DO NOTHING;

-- ============================================================
-- 9. KNOWLEDGE ITEMS — Base de conhecimento Telecom
-- ============================================================
INSERT INTO knowledge_items (id, title, content, source) VALUES
  ('f5000000-0000-0000-0000-000000000001', 'Regulamento de Serviços de Telecomunicações ANATEL',
    'A ANATEL regula a prestação de serviços de telecomunicações no Brasil. Operadoras devem cumprir metas de qualidade, cobertura e universalização. Novos serviços requerem licenciamento e homologação de equipamentos. O uso do espectro de radiofrequência é regulado por leilões e autorizações específicas.',
    'ANATEL - Resolução nº 717/2019'),
  ('f5000000-0000-0000-0000-000000000002', 'LGPD e Telecomunicações',
    'A Lei 13.709/2018 (LGPD) impacta diretamente operadoras de telecomunicação na coleta e processamento de dados de localização, metadados de comunicação e dados cadastrais. É necessário DPO dedicado, consentimento explícito para uso de dados de geolocalização e data mapping completo da cadeia de valor.',
    'Lei 13.709/2018 - LGPD'),
  ('f5000000-0000-0000-0000-000000000003', 'Mercado de Telecomunicações Brasil 2024-2026',
    'O mercado brasileiro de telecomunicações fatura R$ 280 bilhões/ano. TIM detém ~24% do mercado móvel. 5G standalone está em expansão nas capitais. Fibra óptica FTTH cresce 30% a.a. O segmento B2B representa oportunidade de R$ 50 bilhões para soluções de nuvem, IoT e segurança.',
    'Teleco / ANATEL Relatório Anual'),
  ('f5000000-0000-0000-0000-000000000004', 'Estratégia 5G TIM Brasil',
    'TIM lidera cobertura 5G SA no Brasil com presença em 300+ cidades. A estratégia foca em: (1) 5G para consumidor com experiências de AR/VR e gaming, (2) 5G para enterprise com private networks e edge computing, (3) 5G para agronegócio com fazendas conectadas. CAPEX previsto de R$ 4.5 bilhões em 3 anos.',
    'TIM SA - Investor Relations 2024'),
  ('f5000000-0000-0000-0000-000000000005', 'Competição no Mercado Telecom Brasileiro',
    'Principais concorrentes: Vivo (Telefônica) com 33% market share, líder em fibra e convergência; Claro (América Móvil) com 27%, forte em TV paga e bundled; Oi em reestruturação focando em fibra wholesale. TIM diferencia-se por melhor custo-benefício e liderança em 5G.',
    'Relatório Setorial Telecom 2024');

-- ============================================================
-- 10. EPICS — Cenários em diferentes estágios do workflow
-- ============================================================

-- Epic 1: IDEA (nova ideia)
INSERT INTO epics (id, title, description, market_opportunity, customer_problem, strategy_alignment, stage, maturity_score, created_by, created_at, updated_at) VALUES
  ('10000000-0000-0000-0000-000000000001',
   'TIM Gaming Arena — Plataforma de Cloud Gaming 5G',
   'Plataforma de cloud gaming powered by 5G que permite jogos AAA em qualquer dispositivo sem console. Parceria com publishers de games para catálogo exclusivo. Latência ultra-baixa garantida pela rede 5G SA da TIM.',
   'Mercado de gaming no Brasil movimenta R$ 12 bilhões/ano com 100M+ gamers. Cloud gaming elimina barreira do hardware caro.',
   'Gamers brasileiros não conseguem acessar jogos AAA por falta de consoles ou PCs potentes. Latência alta nas conexões atuais impede cloud gaming viável.',
   'Alinhado com estratégia 5G consumer e diferenciação por conteúdo exclusivo',
   'IDEA', 0, 'b0000000-0000-0000-0000-000000000001',
   NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days');

-- Epic 2: STRUCTURE (estruturado, pronto para AI)
INSERT INTO epics (id, title, description, market_opportunity, customer_problem, strategy_alignment, stage, maturity_score, created_by, created_at, updated_at) VALUES
  ('10000000-0000-0000-0000-000000000002',
   'TIM Agro Connect — IoT para Agronegócio',
   'Plataforma IoT completa para o agronegócio brasileiro: monitoramento de solo, clima, rebanho e maquinário via sensores conectados por NB-IoT e LTE-M na rede TIM. Dashboard com IA para otimização de safra.',
   'Agronegócio representa 25% do PIB brasileiro. Apenas 15% das fazendas usam IoT. Mercado de agritech estimado em R$ 8 bilhões até 2026.',
   'Produtores rurais perdem 20-30% da produção por falta de monitoramento em tempo real. Cobertura de internet no campo é limitada e soluções existentes são caras.',
   'Alinhado com expansão de IoT e cobertura rural 4G/5G. Diferenciação pelo bundle telecom+IoT',
   'STRUCTURE', 15, 'b0000000-0000-0000-0000-000000000009',
   NOW() - INTERVAL '5 days', NOW() - INTERVAL '3 days');

-- Epic 3: AI_ANALYSIS (com assessment, achando viabilidade)
INSERT INTO epics (id, title, description, market_opportunity, customer_problem, strategy_alignment, stage, maturity_score, created_by, created_at, updated_at) VALUES
  ('10000000-0000-0000-0000-000000000003',
   'TIM Safe — Segurança Digital para PMEs',
   'Pacote de segurança cibernética para PMEs: firewall gerenciado, proteção contra ransomware, backup em nuvem e SOC 24/7 como serviço. Bundled com planos de internet empresarial da TIM.',
   'PMEs sofrem 60% dos ataques cibernéticos no Brasil. Mercado de cybersecurity para PME é de R$ 5 bilhões e cresce 25% a.a.',
   'PMEs não têm equipe de TI dedicada para segurança. Soluções enterprise são caras e complexas demais. 70% das PMEs já sofreram algum incidente de segurança.',
   'Gera receita recorrente no segmento B2B e fortalece proposta de valor TIM Empresas',
   'AI_ANALYSIS', 62, 'b0000000-0000-0000-0000-000000000001',
   NOW() - INTERVAL '10 days', NOW() - INTERVAL '5 days');

-- Epic 4: BUSINESS_CASE (com business case gerado)
INSERT INTO epics (id, title, description, market_opportunity, customer_problem, strategy_alignment, stage, maturity_score, created_by, created_at, updated_at) VALUES
  ('10000000-0000-0000-0000-000000000004',
   'TIM Health — Telemedicina 5G',
   'Plataforma de telemedicina powered by 5G com videoconsulta em ultra-HD, monitoramento remoto de pacientes via wearables IoT e integração com prontuário eletrônico. Parceria com operadoras de saúde.',
   'Mercado de telemedicina no Brasil atingiu R$ 3 bilhões em 2024 e cresce 35% a.a. pós-pandemia. 5G viabiliza diagnóstico remoto de alta fidelidade.',
   'Pacientes em regiões remotas esperam meses por consulta especialista. Qualidade de vídeo atual limita diagnóstico remoto. Integração entre sistemas de saúde é precária.',
   'Posiciona TIM como enabler de saúde digital. Alto ARPU no segmento saúde.',
   'BUSINESS_CASE', 72, 'b0000000-0000-0000-0000-000000000001',
   NOW() - INTERVAL '20 days', NOW() - INTERVAL '8 days');

-- Epic 5: GOVERNANCE (em aprovação)
INSERT INTO epics (id, title, description, market_opportunity, customer_problem, strategy_alignment, stage, maturity_score, created_by, created_at, updated_at) VALUES
  ('10000000-0000-0000-0000-000000000005',
   'TIM Pay — Carteira Digital e Pagamentos Móveis',
   'Carteira digital integrada ao app TIM com pagamentos via NFC/QR code, recarga de celular como moeda, microcrédito para clientes pré-pago e programa de cashback. Licença de instituição de pagamento BACEN.',
   'Brasil tem 45M de desbancarizados. Mercado de pagamentos digitais cresce 40% a.a. TIM tem 60M de clientes ativos como base inicial.',
   'Clientes pré-pago têm dificuldade de acesso a serviços financeiros. Recarga de celular é fragmentada. Não existe solução que integre telecom e pagamentos de forma nativa.',
   'Nova linha de receita em serviços financeiros. Aumenta retenção e ARPU do pré-pago.',
   'GOVERNANCE', 78, 'b0000000-0000-0000-0000-000000000009',
   NOW() - INTERVAL '30 days', NOW() - INTERVAL '10 days');

-- Epic 6: DECISION (aprovado, pronto para virar initiative)
INSERT INTO epics (id, title, description, market_opportunity, customer_problem, strategy_alignment, stage, maturity_score, created_by, created_at, updated_at) VALUES
  ('10000000-0000-0000-0000-000000000006',
   'TIM Edge Cloud — Computação de Borda para Indústria 4.0',
   'Infraestrutura de edge computing co-localizada nas torres 5G da TIM, oferecendo latência sub-10ms para aplicações industriais: robótica autônoma, visão computacional para controle de qualidade e digital twins.',
   'Mercado de edge computing na América Latina estimado em US$ 8 bilhões até 2027. Indústria 4.0 requer processamento local com latência mínima.',
   'Fábricas e operações industriais precisam de processamento em tempo real que a nuvem pública não oferece pela latência. Soluções on-premise são caras e não escaláveis.',
   'Monetiza infraestrutura de rede 5G com serviços de alto valor. Estratégia de B2B premium.',
   'DECISION', 85, 'b0000000-0000-0000-0000-000000000001',
   NOW() - INTERVAL '45 days', NOW() - INTERVAL '12 days');

-- Epic 7: INITIATIVE_BOARD (aprovado e publicado)
INSERT INTO epics (id, title, description, market_opportunity, customer_problem, strategy_alignment, stage, maturity_score, created_by, created_at, updated_at) VALUES
  ('10000000-0000-0000-0000-000000000007',
   'TIM Smart City — Plataforma de Cidades Inteligentes',
   'Plataforma integrada para gestão urbana: iluminação pública inteligente, monitoramento de tráfego, sensores ambientais e Wi-Fi público. Modelo B2G com contratos de longo prazo.',
   'Mercado de smart cities no Brasil é de R$ 6 bilhões com crescimento de 20% a.a. Licitações públicas priorizam soluções integradas.',
   'Prefeituras gerenciam serviços urbanos de forma fragmentada, sem dados integrados. Desperdício de energia em iluminação pública chega a 40%.',
   'Contratos B2G de 5-10 anos garantem receita recorrente. Posiciona TIM como parceiro de transformação digital.',
   'INITIATIVE_BOARD', 88, 'b0000000-0000-0000-0000-000000000009',
   NOW() - INTERVAL '60 days', NOW() - INTERVAL '15 days');

-- Epic 8: IDEA (outra ideia nova)
INSERT INTO epics (id, title, description, market_opportunity, customer_problem, strategy_alignment, stage, maturity_score, created_by, created_at, updated_at) VALUES
  ('10000000-0000-0000-0000-000000000008',
   'TIM Learn — Plataforma de Educação Mobile',
   'Plataforma de educação mobile com cursos profissionalizantes e conteúdo educativo com tráfego zero-rating. Parcerias com universidades e plataformas EdTech.',
   'Brasil tem 70M de pessoas sem acesso a educação de qualidade. Mercado EdTech movimenta R$ 4 bilhões. Zero-rating diferencia da concorrência.',
   'Estudantes de baixa renda gastam grande parte da renda em dados móveis para assistir aulas online. Conteúdo educativo de qualidade é inacessível.',
   'Impacto social + diferenciação competitiva. Fortalece imagem ESG da TIM.',
   'IDEA', 0, 'b0000000-0000-0000-0000-000000000002',
   NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day');

-- ============================================================
-- 11. AI ASSESSMENTS — Para epics que já passaram por análise
-- ============================================================

-- Assessment para Epic 3 (TIM Safe — em AI_ANALYSIS)
INSERT INTO ai_assessments (id, epic_id, score, summary, recommendations) VALUES
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', 62,
   'O produto TIM Safe apresenta forte viabilidade no segmento PME com demanda crescente por segurança cibernética. O bundling com planos empresariais cria barreira competitiva. Riscos identificados: integração com múltiplos vendors de segurança e necessidade de SOC 24/7 requer investimento operacional significativo.',
   '["Priorizar MVP com firewall gerenciado e backup, adicionando SOC em fase 2", "Estabelecer parceria com CrowdStrike ou Fortinet para reduzir time-to-market", "Definir SLA diferenciado para PMEs (4h para incidentes críticos)", "Criar bundle promocional com TIM Empresas Fibra + TIM Safe"]');

INSERT INTO ai_findings (id, assessment_id, domain, finding, severity) VALUES
  ('21000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'MARKET',      'Mercado de cybersecurity para PME cresce 25% a.a. com baixa penetração atual de soluções gerenciadas', 'LOW'),
  ('21000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'FINANCIAL',   'Investimento inicial estimado em R$ 15M para SOC + plataforma. Payback projetado em 18 meses com 10K clientes', 'MEDIUM'),
  ('21000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', 'RISK',        'Dependência de vendors terceiros para engines de segurança. Risco de SLA em cadeia.', 'MEDIUM'),
  ('21000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000001', 'REGULATORY',  'LGPD exige que dados de monitoramento de clientes sejam anonimizados. Necessário DPO dedicado ao produto.', 'HIGH'),
  ('21000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000001', 'STRATEGY',    'Alinhamento forte com estratégia B2B. Diferenciação pelo bundle telecom+segurança.', 'LOW');

-- Assessment para Epic 4 (TIM Health — em BUSINESS_CASE)
INSERT INTO ai_assessments (id, epic_id, score, summary, recommendations) VALUES
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000004', 72,
   'TIM Health tem alto potencial mas requer investimento significativo em compliance de saúde (ANVISA, CFM) e infraestrutura 5G dedicada. O mercado de telemedicina está aquecido pós-pandemia. Parceria com operadora de saúde é crítica para viabilidade.',
   '["Iniciar com teleconsulta em especialidades de alta demanda (dermatologia, psiquiatria)", "Parceria estratégica com Hapvida ou SulAmérica para base de pacientes", "Infraestrutura 5G dedicada em hospitais parceiros como prova de conceito", "Modelo freemium: consulta básica grátis para clientes TIM, premium para não-clientes"]');

INSERT INTO ai_findings (id, assessment_id, domain, finding, severity) VALUES
  ('21000000-0000-0000-0000-000000000010', '20000000-0000-0000-0000-000000000002', 'MARKET',      'Telemedicina no Brasil cresce 35% a.a. 5G viabiliza diagnóstico remoto de alta fidelidade. Mercado endereçável: R$ 3 bilhões.', 'LOW'),
  ('21000000-0000-0000-0000-000000000011', '20000000-0000-0000-0000-000000000002', 'REGULATORY',  'Resolução CFM 2.314/2022 regulamenta telemedicina mas exige registro de profissionais e armazenamento seguro de prontuários. LGPD classifica dados de saúde como sensíveis.', 'HIGH'),
  ('21000000-0000-0000-0000-000000000012', '20000000-0000-0000-0000-000000000002', 'FINANCIAL',   'CAPEX estimado: R$ 25M (plataforma + integração). Receita projetada: R$ 80M em 3 anos. Payback: 24 meses.', 'MEDIUM'),
  ('21000000-0000-0000-0000-000000000013', '20000000-0000-0000-0000-000000000002', 'RISK',        'Risco de integração com sistemas legados de saúde (HL7/FHIR). Necessário investimento em interoperabilidade.', 'MEDIUM'),
  ('21000000-0000-0000-0000-000000000014', '20000000-0000-0000-0000-000000000002', 'STRATEGY',    'Posiciona TIM no ecossistema de saúde digital. Alto ARPU e contratos de longo prazo.', 'LOW');

-- Assessment para Epic 5 (TIM Pay — em GOVERNANCE)
INSERT INTO ai_assessments (id, epic_id, score, summary, recommendations) VALUES
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000005', 78,
   'TIM Pay tem potencial disruptivo ao integrar telecomunicação com serviços financeiros. A base de 60M de clientes garante escala inicial. Principais desafios: obtenção de licença BACEN e compliance com regulação financeira. Risco de canibalização de receita de recarga.',
   '["Solicitar licença de Instituição de Pagamento no BACEN imediatamente — processo leva 6-12 meses", "Iniciar com carteira digital e pagamentos QR Code, NFC na fase 2", "Microcrédito apenas após 12 meses de operação e base sólida de dados de comportamento", "Programa de cashback em recarga como motor de adoção inicial"]');

INSERT INTO ai_findings (id, assessment_id, domain, finding, severity) VALUES
  ('21000000-0000-0000-0000-000000000020', '20000000-0000-0000-0000-000000000003', 'MARKET',      'Brasil tem 45M de desbancarizados. Pix movimentou R$ 17 trilhões em 2024. Carteiras digitais crescem 50% a.a.', 'LOW'),
  ('21000000-0000-0000-0000-000000000021', '20000000-0000-0000-0000-000000000003', 'REGULATORY',  'Necessária licença de Instituição de Pagamento do BACEN. Compliance com regulação de prevenção à lavagem (COAF). LGPD para dados financeiros.', 'HIGH'),
  ('21000000-0000-0000-0000-000000000022', '20000000-0000-0000-0000-000000000003', 'FINANCIAL',   'Investimento: R$ 40M (plataforma + licença + compliance). Receita: R$ 200M em 3 anos com take rate de 1.5% e microcrédito.', 'MEDIUM'),
  ('21000000-0000-0000-0000-000000000023', '20000000-0000-0000-0000-000000000003', 'RISK',        'Risco regulatório alto: BACEN pode negar licença. Risco de fraude em microcrédito para população sem histórico bancário.', 'HIGH'),
  ('21000000-0000-0000-0000-000000000024', '20000000-0000-0000-0000-000000000003', 'STRATEGY',    'Nova vertical de receita. Aumenta retenção no pré-pago e cria ecossistema de serviços financeiros.', 'LOW');

-- Assessment para Epic 6 (TIM Edge Cloud — em DECISION)
INSERT INTO ai_assessments (id, epic_id, score, summary, recommendations) VALUES
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000006', 85,
   'TIM Edge Cloud é altamente viável com forte alinhamento estratégico à infraestrutura 5G existente. A demanda por edge computing industrial é comprovada. A co-localização em torres reduz CAPEX versus competidores cloud. Forte potencial de receita B2B de alto valor.',
   '["Deploy inicial em 5 cidades industriais: São Paulo, Campinas, Curitiba, Porto Alegre, Belo Horizonte", "Parceria com AWS Outposts ou Azure Stack para plataforma de edge", "Foco em 3 verticais: automotiva, farmacêutica e alimentos", "Precificação por latência garantida (SLA-based pricing)"]');

INSERT INTO ai_findings (id, assessment_id, domain, finding, severity) VALUES
  ('21000000-0000-0000-0000-000000000030', '20000000-0000-0000-0000-000000000004', 'MARKET',      'Edge computing na LATAM cresce 30% a.a. Demanda comprovada em manufatura, logística e saúde. TIM tem vantagem por infraestrutura de torres.', 'LOW'),
  ('21000000-0000-0000-0000-000000000031', '20000000-0000-0000-0000-000000000004', 'FINANCIAL',   'CAPEX: R$ 50M para 5 edge sites. Receita: R$ 120M em 3 anos. Margem EBITDA projetada: 45%. Payback: 20 meses.', 'LOW'),
  ('21000000-0000-0000-0000-000000000032', '20000000-0000-0000-0000-000000000004', 'RISK',        'Risco de adoção: mercado de edge ainda é nascente no Brasil. Necessário evangelização com POCs gratuitas.', 'MEDIUM'),
  ('21000000-0000-0000-0000-000000000033', '20000000-0000-0000-0000-000000000004', 'REGULATORY',  'Dados processados em edge podem ter requisitos de residência de dados (LGPD). Conformidade garantida por processamento local.', 'LOW'),
  ('21000000-0000-0000-0000-000000000034', '20000000-0000-0000-0000-000000000004', 'STRATEGY',    'Diferenciação premium no B2B. Cria lock-in por infraestrutura dedicada. Complementa 5G enterprise.', 'LOW');

-- Assessment para Epic 7 (TIM Smart City — em INITIATIVE_BOARD)
INSERT INTO ai_assessments (id, epic_id, score, summary, recommendations) VALUES
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000007', 88,
   'TIM Smart City tem excelente viabilidade com contratos B2G de longo prazo. A plataforma integrada diferencia versus soluções pontuais de concorrentes. Forte apelo ESG. Risco principal é ciclo longo de vendas em licitações públicas.',
   '["Participar do Smart City Expo LATAM para posicionamento", "POC com prefeitura de Curitiba (já demonstrou interesse)", "Modelo de financiamento via PPP (Parceria Público-Privada)", "Integrar plataforma com dados abertos e painéis cidadãos"]');

INSERT INTO ai_findings (id, assessment_id, domain, finding, severity) VALUES
  ('21000000-0000-0000-0000-000000000040', '20000000-0000-0000-0000-000000000005', 'MARKET',      'Smart cities no Brasil: R$ 6 bilhões com crescimento de 20% a.a. 60% dos municípios com +100K habitantes planejam investir em tecnologia urbana.', 'LOW'),
  ('21000000-0000-0000-0000-000000000041', '20000000-0000-0000-0000-000000000005', 'FINANCIAL',   'Contrato médio: R$ 15M por cidade. Margem operacional: 35%. Pipeline inicial de 10 cidades = R$ 150M.', 'LOW'),
  ('21000000-0000-0000-0000-000000000042', '20000000-0000-0000-0000-000000000005', 'REGULATORY',  'Licitações públicas seguem Lei 14.133/2021. Necessário certificações de segurança e compliance com Lei de Acesso à Informação.', 'MEDIUM'),
  ('21000000-0000-0000-0000-000000000043', '20000000-0000-0000-0000-000000000005', 'RISK',        'Ciclo de vendas longo (6-18 meses). Risco político em mudanças de gestão municipal. Mitigação: contratos plurianuais.', 'MEDIUM'),
  ('21000000-0000-0000-0000-000000000044', '20000000-0000-0000-0000-000000000005', 'STRATEGY',    'Receita recorrente de longo prazo. Forte apelo ESG. Posiciona TIM como parceiro de transformação digital pública.', 'LOW');

-- ============================================================
-- 12. ARTIFACTS — Business cases e análises gerados
-- ============================================================

-- Artifacts para Epic 4 (TIM Health)
INSERT INTO artifacts (id, epic_id, type, content, generated_by_ai) VALUES
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000004', 'BUSINESS_CASE',
   '{"title": "Business Case - TIM Health", "summary": "Plataforma de telemedicina 5G para o mercado brasileiro", "investment": "R$ 25M", "projectedRevenue": "R$ 80M em 3 anos", "payback": "24 meses", "targetMarket": "Operadoras de saúde e hospitais", "differentiator": "Qualidade 5G + integração com wearables IoT"}',
   true),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000004', 'FINANCIAL_MODEL',
   '{"capex": 25000000, "opexAnnual": 8000000, "revenueYear1": 15000000, "revenueYear2": 30000000, "revenueYear3": 80000000, "marginTarget": 0.40, "breakEvenMonth": 24, "npv": 42000000, "irr": 0.35}',
   true),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000004', 'MARKET_ANALYSIS',
   '{"marketSize": "R$ 3 bilhões", "growth": "35% a.a.", "competitors": ["Conexa Saúde", "Teladoc", "Dr. Consulta Online"], "timAdvantage": "Infraestrutura 5G própria garante qualidade de vídeo e latência", "targetSegment": "Planos corporativos e operadoras de saúde"}',
   true);

-- Artifacts para Epic 5 (TIM Pay)
INSERT INTO artifacts (id, epic_id, type, content, generated_by_ai) VALUES
  ('30000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000005', 'BUSINESS_CASE',
   '{"title": "Business Case - TIM Pay", "summary": "Carteira digital e pagamentos móveis para 60M de clientes TIM", "investment": "R$ 40M", "projectedRevenue": "R$ 200M em 3 anos", "payback": "18 meses", "targetMarket": "Clientes TIM pré-pago e desbancarizados", "differentiator": "Integração nativa com telecom, microcrédito via dados de comportamento"}',
   true),
  ('30000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000005', 'FINANCIAL_MODEL',
   '{"capex": 40000000, "opexAnnual": 12000000, "revenueYear1": 30000000, "revenueYear2": 80000000, "revenueYear3": 200000000, "marginTarget": 0.25, "breakEvenMonth": 18, "npv": 95000000, "irr": 0.52}',
   true),
  ('30000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000005', 'RISK_ASSESSMENT',
   '{"overallRisk": "HIGH", "regulatoryRisk": "Licença BACEN necessária — processo 6-12 meses", "operationalRisk": "Fraude em microcrédito — necessário scoring AI", "marketRisk": "Competição com PicPay, Mercado Pago, Nubank", "mitigations": ["POC com grupo controlado antes do launch", "Parceria com fintech licenciada como bridge", "Scoring de crédito baseado em dados de telecom"]}',
   true);

-- Artifacts para Epic 6 (TIM Edge Cloud)
INSERT INTO artifacts (id, epic_id, type, content, generated_by_ai) VALUES
  ('30000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000006', 'BUSINESS_CASE',
   '{"title": "Business Case - TIM Edge Cloud", "summary": "Computação de borda em torres 5G para indústria 4.0", "investment": "R$ 50M", "projectedRevenue": "R$ 120M em 3 anos", "payback": "20 meses", "targetMarket": "Manufatura, logística e saúde", "differentiator": "Co-localização em torres TIM, latência sub-10ms garantida"}',
   true),
  ('30000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000006', 'FINANCIAL_MODEL',
   '{"capex": 50000000, "opexAnnual": 10000000, "revenueYear1": 20000000, "revenueYear2": 50000000, "revenueYear3": 120000000, "marginTarget": 0.45, "breakEvenMonth": 20, "npv": 65000000, "irr": 0.38}',
   true);

-- Artifacts para Epic 7 (TIM Smart City)
INSERT INTO artifacts (id, epic_id, type, content, generated_by_ai) VALUES
  ('30000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000007', 'BUSINESS_CASE',
   '{"title": "Business Case - TIM Smart City", "summary": "Plataforma integrada de cidades inteligentes com contratos B2G de longo prazo", "investment": "R$ 30M", "projectedRevenue": "R$ 150M em 3 anos", "payback": "18 meses", "targetMarket": "Prefeituras de cidades +100K habitantes", "differentiator": "Plataforma integrada vs soluções pontuais, cobertura 5G/IoT nacional"}',
   true),
  ('30000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000007', 'FINANCIAL_MODEL',
   '{"capex": 30000000, "opexAnnual": 8000000, "revenueYear1": 25000000, "revenueYear2": 60000000, "revenueYear3": 150000000, "marginTarget": 0.35, "breakEvenMonth": 18, "npv": 85000000, "irr": 0.45}',
   true);

-- ============================================================
-- 13. APPROVALS — Aprovações departamentais
-- ============================================================

-- Approvals para Epic 5 (TIM Pay — em GOVERNANCE)
INSERT INTO approvals (id, epic_id, department, status, comments, approved_at) VALUES
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000005', 'FINANCIAL',   'APPROVED',         'Modelo financeiro sólido. ROI atrativo. Recomendo aprovação condicionada à obtenção de licença BACEN.', NOW() - INTERVAL '12 days'),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000005', 'REGULATORY',  'REQUEST_CHANGES',  'Necessário detalhar o plano de compliance BACEN e COAF antes de aprovar. Incluir timeline de obtenção de licença.', NOW() - INTERVAL '11 days'),
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000005', 'PRODUCT',     'APPROVED',         'Produto com forte potencial de diferenciação. Base de clientes garante tração inicial.', NOW() - INTERVAL '13 days');

-- Approvals para Epic 6 (TIM Edge Cloud — em DECISION, todas aprovadas)
INSERT INTO approvals (id, epic_id, department, status, comments, approved_at) VALUES
  ('40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000006', 'FINANCIAL',   'APPROVED', 'CAPEX justificado pela margem EBITDA de 45%. NPV positivo de R$ 65M.', NOW() - INTERVAL '15 days'),
  ('40000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000006', 'REGULATORY',  'APPROVED', 'Conformidade LGPD garantida pelo processamento local. Sem impedimentos regulatórios.', NOW() - INTERVAL '14 days'),
  ('40000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000006', 'PRODUCT',     'APPROVED', 'Forte alinhamento estratégico com 5G enterprise. Aprovado para decisão executiva.', NOW() - INTERVAL '13 days');

-- Approvals para Epic 7 (TIM Smart City — tudo aprovado)
INSERT INTO approvals (id, epic_id, department, status, comments, approved_at) VALUES
  ('40000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000007', 'FINANCIAL',   'APPROVED', 'Contratos B2G de longo prazo garantem previsibilidade de receita. Aprovado.', NOW() - INTERVAL '20 days'),
  ('40000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000007', 'REGULATORY',  'APPROVED', 'Compliance com Lei 14.133/2021 e Lei de Acesso à Informação verificado.', NOW() - INTERVAL '19 days'),
  ('40000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000007', 'PRODUCT',     'APPROVED', 'Plataforma integrada é diferencial competitivo claro. ESG forte.', NOW() - INTERVAL '18 days');

-- ============================================================
-- 14. DECISIONS — Decisões executivas
-- ============================================================

-- Decision para Epic 6 (TIM Edge Cloud — APPROVED)
INSERT INTO decisions (id, epic_id, decision, decided_by, comments, decided_at) VALUES
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000006', 'APPROVED',
   'b0000000-0000-0000-0000-000000000006',
   'Aprovado pelo Comitê Executivo. TIM Edge Cloud é estratégico para monetização do 5G no segmento B2B. Iniciar deploy em 5 cidades conforme recomendação.',
   NOW() - INTERVAL '12 days');

-- Decision para Epic 7 (TIM Smart City — APPROVED)
INSERT INTO decisions (id, epic_id, decision, decided_by, comments, decided_at) VALUES
  ('50000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000007', 'APPROVED',
   'b0000000-0000-0000-0000-000000000006',
   'Aprovado unanimemente. TIM Smart City posiciona a empresa como líder em transformação digital urbana. Iniciar POC com Curitiba.',
   NOW() - INTERVAL '15 days');

-- ============================================================
-- 15. INITIATIVES — Epics aprovados viram iniciativas
-- ============================================================

-- Initiative para Epic 7 (TIM Smart City — ACTIVE)
INSERT INTO initiatives (id, epic_id, name, description, status, created_at) VALUES
  ('60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000007',
   'TIM Smart City — Fase 1: POC Curitiba',
   'Prova de conceito com a Prefeitura de Curitiba: iluminação inteligente em 3 bairros, monitoramento de tráfego em 15 cruzamentos e sensores ambientais em 5 parques.',
   'ACTIVE', NOW() - INTERVAL '10 days');

-- ============================================================
-- 16. PARTICIPATIONS — Times envolvidos nas iniciativas
-- ============================================================
INSERT INTO participations (id, initiative_id, team_id, stage) VALUES
  ('70000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'SCOPING'),
  ('70000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'EXECUTION'),
  ('70000000-0000-0000-0000-000000000003', '60000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003', 'EXECUTION'),
  ('70000000-0000-0000-0000-000000000004', '60000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000004', 'DISCOVERY'),
  ('70000000-0000-0000-0000-000000000005', '60000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000008', 'OPERATIONS'),
  ('70000000-0000-0000-0000-000000000006', '60000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000010', 'SCOPING');

-- ============================================================
-- 17. GROUPS — Grupos de governança
-- ============================================================
DELETE FROM groups;
INSERT INTO groups (id, name, description) VALUES
  ('80000000-0000-0000-0000-000000000001', 'Comitê de Produtos',         'Responsável por avaliar e priorizar novos produtos'),
  ('80000000-0000-0000-0000-000000000002', 'Comitê de Governança',       'Aprovação final de investimentos e compliance'),
  ('80000000-0000-0000-0000-000000000003', 'Liderança Executiva',        'C-Level e VPs para decisões estratégicas'),
  ('80000000-0000-0000-0000-000000000004', 'Squad de Inovação',          'Time cross-funcional para explorar novas oportunidades');

INSERT INTO group_members (group_id, user_id) VALUES
  ('80000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001'),
  ('80000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000009'),
  ('80000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002'),
  ('80000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003'),
  ('80000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000004'),
  ('80000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000006'),
  ('80000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000006'),
  ('80000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000005'),
  ('80000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000007'),
  ('80000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000008');

COMMIT;
