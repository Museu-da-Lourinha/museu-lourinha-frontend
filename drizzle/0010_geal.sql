CREATE TABLE "geal_bodies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"title_pt" text NOT NULL,
	"title_en" text,
	"note_pt" text,
	"note_en" text,
	"members" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "geal_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"year" integer NOT NULL,
	"group_pt" text NOT NULL,
	"group_en" text,
	"label_pt" text NOT NULL,
	"label_en" text,
	"file" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "geal_documents_year_idx" ON "geal_documents" USING btree ("year","sort");--> statement-breakpoint
-- Conteúdo atual da página GEAL (antes estava em messages/pt.json).
INSERT INTO "geal_bodies" ("sort", "title_pt", "note_pt", "members") VALUES
(0, 'Mesa da Assembleia-Geral', 'Eleitos a 4 de outubro de 2024, para o triénio 2024/2027.', '[{"name": "Vital Rosário", "initials": "VR", "rolePt": "Presidente", "roleEn": null}, {"name": "David Margarido", "initials": "DM", "rolePt": "Vice-Presidente", "roleEn": null}, {"name": "Marta Mateus", "initials": "MM", "rolePt": "Secretária", "roleEn": null}]'::jsonb),
(10, 'Direção', 'Eleitos a 4 de outubro de 2024, para o triénio 2024/2027.', '[{"name": "Margarida Nobre", "initials": "MN", "rolePt": "Presidente", "roleEn": null}, {"name": "Ricardo Gomes", "initials": "RG", "rolePt": "Vice-Presidente", "roleEn": null}, {"name": "Alexandre Rovisco", "initials": "AR", "rolePt": "Tesoureiro", "roleEn": null}, {"name": "Sofia Cabral Lopes", "initials": "SL", "rolePt": "Secretária", "roleEn": null}, {"name": "Pedro Silva", "initials": "PS", "rolePt": "Vogal", "roleEn": null}, {"name": "Sofia Simões", "initials": "SS", "rolePt": "Vogal", "roleEn": null}, {"name": "Mário Silva", "initials": "MS", "rolePt": "Vogal", "roleEn": null}, {"name": "Hernâni Santos", "initials": "HS", "rolePt": "Suplente", "roleEn": null}]'::jsonb),
(20, 'Conselho Fiscal', 'Eleitos a 4 de outubro de 2024, para o triénio 2024/2027.', '[{"name": "Pedro Fonseca", "initials": "PF", "rolePt": "Presidente", "roleEn": null}, {"name": "João Ferreira", "initials": "JF", "rolePt": "Secretário", "roleEn": null}, {"name": "Luís Correia", "initials": "LC", "rolePt": "Relator", "roleEn": null}]'::jsonb);
--> statement-breakpoint
INSERT INTO "geal_documents" ("year", "group_pt", "label_pt", "file", "sort") VALUES
(2026, 'Plano Anual de Atividades e Orçamento', 'Convocatória', '/ficheiros/geal/assembleia-geral/2026/paa-e-oa-2026/convocatoria-geal-12-2025.pdf', 0),
(2026, 'Plano Anual de Atividades e Orçamento', 'Plano Anual de Atividades 2026', '/ficheiros/geal/assembleia-geral/2026/paa-e-oa-2026/plano-de-atividades-2026.pdf', 10),
(2026, 'Plano Anual de Atividades e Orçamento', 'Plano Anual de Atividades — Departamento de Investigação 2026', '/ficheiros/geal/assembleia-geral/2026/paa-e-oa-2026/paa2026-departamento-de-investigacao.pdf', 20),
(2026, 'Plano Anual de Atividades e Orçamento', 'Orçamento Anual 2026', '/ficheiros/geal/assembleia-geral/2026/paa-e-oa-2026/orcamento-geal-2026.pdf', 30),
(2025, 'Plano Anual de Atividades e Orçamento', 'Convocatória', '/ficheiros/geal/assembleia-geral/2025/paa-e-oa-2025/convocatoria-ag-geal.pdf', 40),
(2025, 'Plano Anual de Atividades e Orçamento', 'Plano Anual de Atividades 2025', '/ficheiros/geal/assembleia-geral/2025/paa-e-oa-2025/plano-de-atividade-2025.pdf', 50),
(2025, 'Plano Anual de Atividades e Orçamento', 'Orçamento Anual 2025', '/ficheiros/geal/assembleia-geral/2025/paa-e-oa-2025/orcamento-2025-final.pdf', 60),
(2025, 'Relatório Anual de Atividades e de Contas', 'Convocatória', '/ficheiros/geal/assembleia-geral/2025/raa-e-rc-de-2025/convocatoria-geal-marco-2026.pdf', 70),
(2025, 'Relatório Anual de Atividades e de Contas', 'Relatório Anual de Atividades 2025', '/ficheiros/geal/assembleia-geral/2025/raa-e-rc-de-2025/relatorio-anual-atividades-2025.pdf', 80),
(2025, 'Relatório Anual de Atividades e de Contas', 'Relatório Anual do Departamento de Investigação Científica 2025', '/ficheiros/geal/assembleia-geral/2025/raa-e-rc-de-2025/relatorio-anual-do-dic-2025.pdf', 90),
(2025, 'Relatório Anual de Atividades e de Contas', 'Relatório Anual de Contas 2025', '/ficheiros/geal/assembleia-geral/2025/raa-e-rc-de-2025/relatorio-de-contas-2025.pdf', 100),
(2024, 'Assembleia Geral Extraordinária Eletiva', 'Convocatória', '/ficheiros/geal/assembleia-geral/2024/ag-extraordinario-electiva/convocatoria-ag-geal-eletiva-20241004.pdf', 110),
(2024, 'Assembleia Geral Extraordinária Eletiva', 'Lista Candidata — Triénio 2024/2027', '/ficheiros/geal/assembleia-geral/2024/ag-extraordinario-electiva/lista-candidata-2024-2027.pdf', 120),
(2024, 'Relatório Anual de Atividades e de Contas', 'Convocatória', '/ficheiros/geal/assembleia-geral/2024/raa-e-rc-de-2024/convocatoria-ag-geal-202403.pdf', 130),
(2024, 'Relatório Anual de Atividades e de Contas', 'Relatório Anual de Atividades 2024', '/ficheiros/geal/assembleia-geral/2024/raa-e-rc-de-2024/relatorio-anual-atividades-2024-consulta.pdf', 140),
(2024, 'Relatório Anual de Atividades e de Contas', 'Anexo 1 — Relatório Anual de Atividades do Departamento de Investigação 2024', '/ficheiros/geal/assembleia-geral/2024/raa-e-rc-de-2024/anexo-1-raa-di-2024-1.pdf', 150),
(2024, 'Relatório Anual de Atividades e de Contas', 'Relatório Anual de Contas 2024', '/ficheiros/geal/assembleia-geral/2024/raa-e-rc-de-2024/relatorio-de-contas-2024-consulta-1.pdf', 160),
(2023, 'Plano Anual de Atividades e Orçamento', 'Convocatória', '/ficheiros/geal/assembleia-geral/2023/paa-e-oa-2023/convocatoria-ag-geal-202212.pdf', 170),
(2023, 'Plano Anual de Atividades e Orçamento', 'Plano Anual de Atividades 2023', '/ficheiros/geal/assembleia-geral/2023/paa-e-oa-2023/plano-actividade-2023.pdf', 180),
(2023, 'Plano Anual de Atividades e Orçamento', 'Orçamento Anual 2023', '/ficheiros/geal/assembleia-geral/2023/paa-e-oa-2023/orcamento-2023.pdf', 190),
(2023, 'Relatório Anual de Atividades e de Contas', 'Convocatória', '/ficheiros/geal/assembleia-geral/2023/raa-e-rc-de-2023/convocatoria-ag-geal-202303.pdf', 200),
(2023, 'Relatório Anual de Atividades e de Contas', 'Relatório Anual de Atividades 2023', '/ficheiros/geal/assembleia-geral/2023/raa-e-rc-de-2023/relatorio-de-actividades-2023.pdf', 210),
(2023, 'Relatório Anual de Atividades e de Contas', 'Relatório Anual de Contas 2023', '/ficheiros/geal/assembleia-geral/2023/raa-e-rc-de-2023/relatorio-de-contas-2023.pdf', 220),
(2022, 'Plano Anual de Atividades e Orçamento', 'Plano Anual de Atividades 2022', '/ficheiros/geal/assembleia-geral/2022/paa-e-oa-2022/paa2022.pdf', 230),
(2022, 'Relatório Anual de Atividades e de Contas', 'Convocatória', '/ficheiros/geal/assembleia-geral/2022/raa-e-rc-de-2022/convocatoria-ag-geal-202303.pdf', 240),
(2022, 'Relatório Anual de Atividades e de Contas', 'Relatório Anual de Atividades 2022', '/ficheiros/geal/assembleia-geral/2022/raa-e-rc-de-2022/relatorio-de-actividades-2022.pdf', 250),
(2022, 'Relatório Anual de Atividades e de Contas', 'Relatório Anual de Contas 2022', '/ficheiros/geal/assembleia-geral/2022/raa-e-rc-de-2022/relatorio-de-contas-2022.pdf', 260),
(2021, 'Plano Anual de Atividades e Orçamento', 'Convocatória', '/ficheiros/geal/assembleia-geral/2021/paa-e-oa-2021/convocatoria-geal-ag-28-11-20.pdf', 270),
(2021, 'Plano Anual de Atividades e Orçamento', 'Plano Anual de Atividades 2021', '/ficheiros/geal/assembleia-geral/2021/paa-e-oa-2021/paa2021.pdf', 280),
(2021, 'Plano Anual de Atividades e Orçamento', 'Orçamento Anual 2021', '/ficheiros/geal/assembleia-geral/2021/paa-e-oa-2021/oa2021.pdf', 290),
(2021, 'Relatório Anual de Atividades e de Contas', 'Convocatória', '/ficheiros/geal/assembleia-geral/2021/raa-e-rc-de-2021/convocatoria-ag-geal-mar2022.pdf', 300),
(2021, 'Relatório Anual de Atividades e de Contas', 'Relatório Anual de Atividades 2021', '/ficheiros/geal/assembleia-geral/2021/raa-e-rc-de-2021/raa2021.pdf', 310),
(2021, 'Relatório Anual de Atividades e de Contas', 'Relatório Anual de Contas 2021', '/ficheiros/geal/assembleia-geral/2021/raa-e-rc-de-2021/rc2021.pdf', 320),
(2021, 'Relatório Anual de Atividades e de Contas', 'Regulamento do Departamento de Investigação do GEAL / Museu da Lourinhã', '/ficheiros/geal/assembleia-geral/2021/raa-e-rc-de-2021/regulamento-departamento-de-investigacao-do-geal-museu-da-lourinha.pdf', 330);
