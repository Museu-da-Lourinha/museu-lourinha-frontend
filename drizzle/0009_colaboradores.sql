CREATE TABLE "museum_staff" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"name" text NOT NULL,
	"initials" text,
	"role_pt" text NOT NULL,
	"role_en" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Equipa atual da página Museu (antes estava no código).
INSERT INTO "museum_staff" ("sort", "name", "initials", "role_pt", "role_en") VALUES
(0, 'Carla Abreu', 'CA', 'Coordenadora Operacional | Museóloga', 'Operations Coordinator | Museologist'),
(10, 'Carla Alexandra Tomás', 'CT', 'Coordenadora Científica | Geóloga', 'Scientific Coordinator | Geologist'),
(20, 'André Saleiro', 'AS', 'Paleontólogo (PhD) | Biólogo', 'Palaeontologist (PhD) | Biologist'),
(30, 'Victor López Rojas', 'VL', 'Biólogo | Paleontólogo | PhD Geología', 'Biologist | Palaeontologist | PhD in Geology'),
(40, 'Cátia F. Ribeiro', 'CR', 'Paleontóloga (MSc) | Bióloga | Preparadora de Fósseis', 'Palaeontologist (MSc) | Biologist | Fossil Preparator'),
(50, 'Micael Martinho', 'MM', 'Preparador de Fósseis', 'Fossil Preparator'),
(60, 'Jorge Beja', 'JB', 'Auxiliar de Museologia', 'Museology Assistant'),
(70, 'Cláudia Tomé', 'CT', 'Assistente Técnica | Licenciada em Relações Públicas e Publicidade', 'Technical Assistant | Degree in Public Relations and Advertising');
