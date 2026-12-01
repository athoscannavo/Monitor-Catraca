# Monitor-Catraca

Sistema de monitoramento de catracas de ônibus em tempo real. Simula embarque/desembarque de passageiros, detecta superlotação, gerencia reparos automáticos e fornece dashboards analíticos.

---

## 🚀 Guia de Inicialização

### 📋 Pré-requisitos

| Ferramenta | Versão Mínima |
|------------|---------------|
| Java | 25 |
| Maven | 3.9+ (usa wrapper `./mvnw`) |
| Docker | 20+ |
| PostgreSQL | 17 (via Docker) |

---

### Início Rápido (Comando Único)

```bash
# Na raiz do projeto
cd C:\Users\athos\Documents\Repositório Athos\Monitor-Catraca

# Inicia PostgreSQL + Aplicação
docker compose up -d postgres && .\mvnw spring-boot:run
```

---

### Passo a Passo Detalhado

#### 1. Iniciar o Banco de Dados (PostgreSQL)
```bash
docker compose up -d postgres
```
- Porta: **5433** (mapeada do 5432 do container)
- Database: `monitor_catraca`
- User: `postgres` / Password: `secret`

#### 2. Verificar se o Banco Subiu
```bash
docker exec monitor-catraca-db pg_isready -U postgres -d monitor_catraca
# Saída esperada: "accepting connections"
```

#### 3. Compilar e Rodar a Aplicação
```bash
.\mvnw spring-boot:run
```
- Porta da aplicação: **8080**
- Endpoint raiz: `http://localhost:8080/`
- API base: `http://localhost:8080/api/`

#### 4. Acessar a Interface Web
Abra no navegador: **http://localhost:8080/**

---

### 🌐 Endpoints Principais

| Endpoint | Método | Descrição |
|----------|--------|-----------|
| `/api/onibus` | GET | Lista todos os ônibus |
| `/api/onibus/{id}` | GET | Detalhes de um ônibus |
| `/api/onibus/{id}/iniciar` | POST | Inicia ônibus (AGUARDANDO_INICIO → EM_OPERACAO) |
| `/api/onibus/{id}/embarque` | POST | Registra embarque `{"quantidade": 10}` |
| `/api/onibus/{id}/desembarque` | POST | Registra desembarque `{"quantidade": 5}` |
| `/api/onibus/empresa/1/ranking/passageiros-minuto` | GET | Ranking por passageiros/min |
| `/api/onibus/empresa/1/ranking/danos` | GET | Ranking por danos |
| `/api/empresas` | GET | Lista empresas |

---

### 🧪 Executar Testes
```bash
.\mvnw test
# Esperado: 13 testes passando
```

---

### 🐳 Parar Tudo
```bash
# Para a aplicação (Ctrl+C no terminal onde rodou mvnw)

# Para o banco
docker compose down

# Para banco + remove volumes (reset completo)
docker compose down -v
```

---

### ⚠️ Problemas Comuns

| Problema | Solução |
|----------|---------|
| **Porta 8080 em uso** | `Get-Process -Id (Get-NetTCPConnection -LocalPort 8080 -State Listen).OwningProcess \| Stop-Process -Force` (PowerShell) |
| **Porta 5433 em uso** | Verifique se outro PostgreSQL está rodando localmente |
| **Flyway migration error** | `docker compose down -v` para resetar o banco e rodar migrations do zero |
| **Compilação falha** | `.\mvnw clean compile` |

---

### 📁 Estrutura de Branches

| Branch | Finalidade |
|--------|------------|
| `main` | Produção / versão estável |
| `v4` | Desenvolvimento atual (próximas features) |
| `feat` | Branch de features anteriores (merged) |

---

### 🔍 Logs Úteis

```bash
# Ver logs da aplicação (se rodou em background)
Get-Content app.log -Tail 50

# Ver logs do PostgreSQL
docker logs monitor-catraca-db -f
```

---

### ✅ Checklist de Verificação Pós-Start

- [ ] `http://localhost:8080/` carrega a interface
- [ ] `http://localhost:8080/api/onibus` retorna JSON com lista de ônibus
- [ ] `http://localhost:8080/api/empresas` retorna empresa padrão
- [ ] Console mostra: `SimuladorSensorJob` rodando a cada 5s (embarque/desembarque)
- [ ] Console mostra: `verificarOnibusEmReparo` rodando a cada 30s
- [ ] Console mostra: `incrementarTempoReparo` rodando a cada 10s

---

## 🏗️ Arquitetura

### Stack Tecnológica
- **Backend**: Spring Boot 4.2 + Java 25
- **Database**: PostgreSQL 17 + Flyway Migrations
- **ORM**: Hibernate/JPA com Optimistic Locking
- **Frontend**: Vanilla JS + HTML/CSS (polling 5s)
- **Scheduler**: `@Scheduled` para jobs periódicos

### Funcionalidades Principais
- ✅ Simulação automática de embarque/desembarque (sensores)
- ✅ Detecção de superlotação (3 paradas consecutivas com 120 pax = 2x capacidade)
- ✅ Reparo automático após 30s em EM_REPARO
- ✅ Desembarque automático na última parada do percurso
- ✅ Ranking por passageiros/minuto, danos, alfabético
- ✅ 33 linhas de ônibus de Canoas (Sogal) + 15 paradas cada
- ✅ Empresa única com limite global de 200 ônibus
- ✅ 13 testes unitários passando

---

## 🗄️ Migrations Flyway

| Versão | Descrição |
|--------|-----------|
| V1 | Cria tabela `onibus` |
| V2 | Adiciona empresas, paradas, danos, status, frota ativa |
| V3 | Optimistic Lock (@Version), tabelas de estatísticas, índices |
| V4 | Remove FK empresa, empresa padrão única |
| V5 | Adiciona 33 linhas de Canoas (Sogal) com 15 paradas cada |

---

## 📊 Jobs Agendados (SimuladorSensorJob)

| Job | Intervalo | Função |
|-----|-----------|--------|
| `iniciarProximoOnibus` | 5s | Inicializa ônibus AGUARDANDO_INICIO sequencialmente |
| `simularCatracaEmbarque` | 5s | Simula embarque aleatório em ônibus EM_OPERACAO |
| `simularSensorSaidaDesembarque` | 5s (offset 2.5s) | Simula desembarque aleatório |
| `atualizarEstatisticasMinuto` | 60s | Calcula média passageiros/minuto |
| `incrementarTempoReparo` | 10s | Incrementa tempo de ônibus em EM_REPARO |
| `verificarOnibusEmReparo` (TransporteService) | 30s | Retorna ônibus para AGUARDANDO_INICIO após 30s |

---

## 🔧 Desenvolvimento

### Rodar em Modo Dev
```bash
.\mvnw spring-boot:run -Dspring-boot.run.profiles=dev
```

### Build do JAR
```bash
.\mvnw clean package
java -jar target/monitor-catraca-0.0.1-SNAPSHOT.jar
```

### Docker Build
```bash
docker build -t monitor-catraca .
docker run -p 8080:8080 monitor-catraca
```

---

## 📝 Licença

Projeto interno - Monitor-Catraca