# 🐳 Monitor-Catraca — Inicialização 100% Docker

Este guia mostra como rodar **tudo** (banco de dados + aplicação) dentro de containers Docker, com um único comando.

## Pré-requisitos

| Ferramenta | Versão Mínima |
|------------|---------------|
| Docker | 20+ |
| Docker Compose | v2 (incluído no Docker Desktop) |

Não é necessário instalar Java, Maven ou PostgreSQL na sua máquina.

## Início rápido (comando único)

Na raiz do projeto:

```bash
# Inicia banco (PostgreSQL) e aplicação em segundo plano
docker compose up -d --build
```

Aguarde alguns segundos para o banco iniciar e a aplicação subir. Depois acesse:

- Interface web: **http://localhost:8080/**
- API base: **http://localhost:8080/api/**

## Como funciona

| Serviço | Porta | Descrição |
|---------|-------|-----------|
| `postgres` | 5433 (host) → 5432 (container) | Banco de dados PostgreSQL 17 |
| `app` | 8080 | Aplicação Spring Boot (Java 25) |

O serviço `app` só inicia depois que o banco está saudável (`depends_on` com `service_healthy`).

## Comandos úteis

```bash
# Verificar se os containers estão rodando
docker compose ps

# Ver logs da aplicação
docker logs -f monitor-catraca-app

# Ver logs do banco
docker logs -f monitor-catraca-db

# Parar todos os containers (mantém os dados do banco)
docker compose stop

# Parar e remover containers (mantém o volume de dados)
docker compose down

# Parar e remover tudo, incluindo o banco de dados (reset completo)
docker compose down -v

# Rebuild da imagem da aplicação (ex: após alterar código)
docker compose up -d --build app
```

## Endpoints principais

| Endpoint | Método | Descrição |
|----------|--------|-----------|
| `/api/onibus` | GET | Lista todos os ônibus |
| `/api/onibus/{id}/iniciar` | POST | Inicia ônibus |
| `/api/onibus/{id}/embarque` | POST | Registra embarque `{"quantidade": 10}` |
| `/api/onibus/{id}/desembarque` | POST | Registra desembarque `{"quantidade": 5}` |
| `/api/empresas` | GET | Lista empresas |

## Reinicie o banco do zero

Se houver erro de migração (Flyway) ou quiser limpar os dados:

```bash
docker compose down -v
docker compose up -d --build
```

## Estrutura de arquivos adicionados

- `Dockerfile` — constrói a imagem da aplicação Spring Boot (multi-stage: build com Maven, runtime com JRE).
- `.dockerignore` — exclui arquivos desnecessários da imagem.
- `compose.yaml` — agora inclui o serviço `app` além do `postgres`.
- `DOCKER.md` — este guia.
