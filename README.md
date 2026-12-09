# Monitor Catraca — Mobilidade Urbana

Sistema de monitoramento de lotação de ônibus em tempo real para a frota de Canoas/RS. Permite acompanhar passageiros atuais, paradas, status de ônibus e gerenciar a frota (cadastro, desativação e reativação).

---

## 🏗️ Estrutura do Projeto

```text
Monitor-Catraca/
├── pom.xml                      # Configuração Maven
├── Dockerfile                   # Imagem da aplicação Java
├── compose.yaml                 # Orquestração (app + postgres)
├── src/
│   ├── main/
│   │   ├── java/
│   │   │   └── dev/athos/monitor_catraca/
│   │   │       ├── controller/    # Controladores REST (OnibusController, OnibusController.java etc.)
│   │   │       ├── dto/           # Objetos de transferência (OnibusResponseDTO, LinhaResponseDTO)
│   │   │       ├── event/         # Eventos de embarque/desembarque (SinalEmbarque, SinalDesembarque...)
│   │   │       ├── job/           # Jobs agendados (SimuladorSensorJob)
│   │   │       ├── model/         # Entidades JPA (Onibus, Parada, StatusOnibus, Linha...)
│   │   │       ├── repository/    # Repositórios JPA (OnibusRepository, LinhaRepository...)
│   │   │       └── service/       # Regras de negócio (TransporteService)
│   │   └── resources/
│   │       ├── application.yaml   # Configuração Spring (banco, Flyway)
│   │       └── db/migration/      # Migrações Flyway (V1 a V11)
│   │       └── static/            # Frontend estático (HTML, CSS, JS)
│   │           ├── index.html     # Painel principal (Frota, Relatórios, Gerenciar)
│   │           ├── mobile.html    # Página mobile para rastreio de ônibus
│   │           ├── app.js         # Lógica frontend (polling, renderização, formulários)
│   │           ├── styles.css     # Estilos (tema escuro, cards, modais)
│   │           └── mobile.css     # Estilos dedicados à página mobile
│   └── test/                    # Testes unitários
```

---

## 🛠️ Stack Tecnológica

### Backend
| Componente | Tecnologia | Função |
|------------|------------|--------|
| Linguagem | **Java 25** | Linguagem principal |
| Framework | **Spring Boot 4.2** | Injeção de dependência, servidor web, autoconfiguração |
| Persistência | **Spring Data JPA / Hibernate** | Mapeamento objeto-relacional (JPA) |
| Banco de dados | **PostgreSQL 17** | Banco relacional onde residem ônibus, paradas, linhas e históricos |
| Migrations | **Flyway** | Versionamento e aplicação automática do esquema do banco |
| Agendamento | **Spring @Scheduled** | Jobs periódicos (simulador de sensores, verificação de reparos) |

### Frontend
| Componente | Tecnologia | Função |
|------------|------------|--------|
| Linguagem | **JavaScript (Vanilla JS)** | Lógica de interface, polling de dados, renderização dinâmica |
| Marcação | **HTML5** | Estrutura das páginas (index.html, mobile.html) |
| Estilização | **CSS3** | Tema escuro, cards, formulários, layout responsivo |
| Dependências | **Nenhuma** | Código vanilla, sem bibliotecas externas (exceto Leaflet planejado) |

### Banco de Dados
| Componente | Tecnologia | Função |
|------------|------------|--------|
| SGBD | **PostgreSQL 17** | Armazena ônibus, paradas, linhas, danos, trajetos e empresas |
| Versionamento | **Flyway** | Aplica migrações SQL (V1 → V11) automaticamente na inicialização |

---

## 🐳 Como Rodar (Docker)

```bash
# Na raiz do projeto
docker compose down -v && docker compose up --build -d
```

A aplicação estará disponível em: **http://localhost:8080/**

- `GET /api/onibus` — lista todos os ônibus
- `GET /api/linhas` — lista todas as linhas cadastradas
- `/mobile.html?id=ID&paradaUsuario=N` — visualização móvel de um ônibus

---

## 📌 Principais Funcionalidades

- Monitoramento em tempo real de lotação de ônibus
- Cadastro, desativação e reativação de ônibus (aba Gerenciar)
- Cálculo automático de numeração sequencial (`N. 1`, `N. 2`, `N. 3`...) por linha
- Simulação automática de embarque/desembarque e reparos
- Visualização mobile com distância estimada até a parada do usuário
- Tela inicial (frota), relatórios e gerenciamento de frota

---

