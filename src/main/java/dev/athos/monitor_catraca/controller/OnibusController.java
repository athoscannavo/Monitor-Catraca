package dev.athos.monitor_catraca.controller;

import dev.athos.monitor_catraca.dto.LinhaResponseDTO;
import dev.athos.monitor_catraca.dto.OnibusResponseDTO;
import dev.athos.monitor_catraca.model.Linha;
import dev.athos.monitor_catraca.model.StatusOnibus;
import dev.athos.monitor_catraca.repository.LinhaRepository;
import dev.athos.monitor_catraca.service.TransporteService;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/onibus")
public class OnibusController {

    private final TransporteService transporteService;
    private final LinhaRepository linhaRepository;

    public OnibusController(TransporteService transporteService,
                            LinhaRepository linhaRepository) {
        this.transporteService = transporteService;
        this.linhaRepository = linhaRepository;
    }

    // ===== ENDPOINTS PRINCIPAIS =====

    @GetMapping
    public ResponseEntity<List<OnibusResponseDTO>> listarTodos() {
        return ResponseEntity.ok(transporteService.listarTodos().stream()
                .map(OnibusResponseDTO::fromEntity)
                .collect(Collectors.toList()));
    }

    @GetMapping("/empresa/{empresaId}")
    public ResponseEntity<List<OnibusResponseDTO>> listarPorEmpresa(@PathVariable Long empresaId) {
        return ResponseEntity.ok(transporteService.listarPorEmpresa(empresaId).stream()
                .map(OnibusResponseDTO::fromEntity)
                .collect(Collectors.toList()));
    }

    @GetMapping("/empresa/{empresaId}/status/{status}")
    public ResponseEntity<List<OnibusResponseDTO>> listarPorEmpresaEStatus(
            @PathVariable Long empresaId,
            @PathVariable StatusOnibus status) {
        return ResponseEntity.ok(transporteService.listarPorEmpresaEStatus(empresaId, status).stream()
                .map(OnibusResponseDTO::fromEntity)
                .collect(Collectors.toList()));
    }

    @GetMapping("/status/{status}")
    public ResponseEntity<List<OnibusResponseDTO>> listarPorStatus(@PathVariable StatusOnibus status) {
        return ResponseEntity.ok(transporteService.listarTodos().stream()
                .filter(o -> o.getStatus() == status)
                .map(OnibusResponseDTO::fromEntity)
                .collect(Collectors.toList()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<OnibusResponseDTO> buscarPorId(@PathVariable Long id) {
        return transporteService.buscarPorId(id)
                .map(OnibusResponseDTO::fromEntity)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/embarque")
    public ResponseEntity<OnibusResponseDTO> registrarEmbarque(
            @PathVariable Long id,
            @RequestParam(defaultValue = "1") int quantidade) {
        dev.athos.monitor_catraca.model.Onibus onibus = transporteService.registrarEmbarque(id, quantidade);
        return ResponseEntity.ok(OnibusResponseDTO.fromEntity(onibus));
    }

    @PostMapping("/{id}/desembarque")
    public ResponseEntity<OnibusResponseDTO> registrarDesembarque(
            @PathVariable Long id,
            @RequestParam(defaultValue = "1") int quantidade) {
        dev.athos.monitor_catraca.model.Onibus onibus = transporteService.registrarDesembarque(id, quantidade);
        return ResponseEntity.ok(OnibusResponseDTO.fromEntity(onibus));
    }

    // ===== NOVOS ENDPOINTS DE CONTROLE DE STATUS =====

    @PostMapping("/{id}/iniciar")
    public ResponseEntity<OnibusResponseDTO> iniciarOnibus(@PathVariable Long id) {
        try {
            dev.athos.monitor_catraca.model.Onibus onibus = transporteService.iniciarOnibus(id);
            return ResponseEntity.ok(OnibusResponseDTO.fromEntity(onibus));
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(null);
        }
    }

    @PostMapping("/{id}/reparar")
    public ResponseEntity<OnibusResponseDTO> repararOnibus(@PathVariable Long id) {
        try {
            dev.athos.monitor_catraca.model.Onibus onibus = transporteService.repararOnibus(id);
            return ResponseEntity.ok(OnibusResponseDTO.fromEntity(onibus));
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(null);
        }
    }

    @PostMapping("/{id}/manutencao")
    public ResponseEntity<OnibusResponseDTO> colocarEmManutencao(@PathVariable Long id) {
        try {
            dev.athos.monitor_catraca.model.Onibus onibus = transporteService.colocarEmManutencao(id);
            return ResponseEntity.ok(OnibusResponseDTO.fromEntity(onibus));
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(null);
        }
    }

    @PostMapping("/{id}/retornar-manutencao")
    public ResponseEntity<OnibusResponseDTO> retornarDaManutencao(@PathVariable Long id) {
        try {
            dev.athos.monitor_catraca.model.Onibus onibus = transporteService.retornarDaManutencao(id);
            return ResponseEntity.ok(OnibusResponseDTO.fromEntity(onibus));
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(null);
        }
    }

    // ===== NOVOS ENDPOINTS DE GERENCIAMENTO DE ÔNIBUS =====

    /**
     * Cadastra um novo ônibus no sistema.
     */
    @PostMapping
    public ResponseEntity<OnibusResponseDTO> cadastrarOnibus(
            @RequestParam String prefixo,
            @RequestParam String linha,
            @RequestParam(defaultValue = "60") Integer capacidadeMaxima,
            @RequestParam(required = false) Long linhaId) {
        try {
            dev.athos.monitor_catraca.model.Onibus onibus = transporteService.cadastrarOnibus(prefixo, linha, capacidadeMaxima, linhaId);
            return ResponseEntity.ok(OnibusResponseDTO.fromEntity(onibus));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(null);
        }
    }

    /**
     * Retorna todas as linhas cadastradas ordenadas alfabeticamente.
     */
    @GetMapping("/linhas")
    public ResponseEntity<List<LinhaResponseDTO>> listarLinhas() {
        List<Linha> linhas = linhaRepository.findAllOrderByNomeAsc();
        List<LinhaResponseDTO> dtos = linhas.stream()
                .map(LinhaResponseDTO::fromEntity)
                .collect(Collectors.toList());
        return ResponseEntity.ok(dtos);
    }

    /**
     * Desativa um ônibus (status DESATIVADO, passageiros zerados).
     */
    @PatchMapping("/{id}/desativar")
    public ResponseEntity<OnibusResponseDTO> desativarOnibus(@PathVariable Long id) {
        try {
            dev.athos.monitor_catraca.model.Onibus onibus = transporteService.desativarOnibus(id);
            return ResponseEntity.ok(OnibusResponseDTO.fromEntity(onibus));
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(null);
        }
    }

    /**
     * Reativa um ônibus desativado (volta para AGUARDANDO_INICIO).
     */
    @PatchMapping("/{id}/reativar")
    public ResponseEntity<OnibusResponseDTO> reativarOnibus(@PathVariable Long id) {
        try {
            dev.athos.monitor_catraca.model.Onibus onibus = transporteService.reativarOnibus(id);
            return ResponseEntity.ok(OnibusResponseDTO.fromEntity(onibus));
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(null);
        }
    }

    /**
     * Deleta definitivamente um ônibus e todas as suas entidades filhas.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletarOnibus(@PathVariable Long id) {
        try {
            transporteService.deletarOnibus(id);
            return ResponseEntity.noContent().build();
        } catch (EntityNotFoundException e) {
            return ResponseEntity.notFound().build();
        }
    }

    // ===== ENDPOINTS DE RELATÓRIOS E RANKINGS =====

    @GetMapping("/empresa/{empresaId}/contadores")
    public ResponseEntity<Map<String, Long>> getContadoresEmpresa(@PathVariable Long empresaId) {
        long ativos = transporteService.contarAtivosPorEmpresa(empresaId);
        long total = transporteService.contarTotalPorEmpresa(empresaId);
        return ResponseEntity.ok(Map.of(
                "ativos", ativos,
                "total", total,
                "limiteAtivos", 20L,
                "limiteTotal", 100L
        ));
    }

    @GetMapping("/empresa/{empresaId}/ranking/danos")
    public ResponseEntity<List<OnibusResponseDTO>> rankingPorDanos(@PathVariable Long empresaId) {
        return ResponseEntity.ok(transporteService.buscarRankingPorDanos(empresaId).stream()
                .map(OnibusResponseDTO::fromEntity)
                .collect(Collectors.toList()));
    }

    @GetMapping("/empresa/{empresaId}/ranking/passageiros-minuto")
    public ResponseEntity<List<OnibusResponseDTO>> rankingPorPassageirosMinuto(@PathVariable Long empresaId) {
        return ResponseEntity.ok(transporteService.buscarRankingPorPassageirosMinuto(empresaId).stream()
                .map(OnibusResponseDTO::fromEntity)
                .collect(Collectors.toList()));
    }

    @GetMapping("/empresa/{empresaId}/ranking/alfabetico")
    public ResponseEntity<List<OnibusResponseDTO>> rankingAlfabetico(@PathVariable Long empresaId) {
        return ResponseEntity.ok(transporteService.buscarRankingAlfabetico(empresaId).stream()
                .map(OnibusResponseDTO::fromEntity)
                .collect(Collectors.toList()));
    }

    @GetMapping("/empresa/{empresaId}/ranking/id")
    public ResponseEntity<List<OnibusResponseDTO>> rankingPorId(@PathVariable Long empresaId) {
        return ResponseEntity.ok(transporteService.buscarRankingPorId(empresaId).stream()
                .map(OnibusResponseDTO::fromEntity)
                .collect(Collectors.toList()));
    }

    @GetMapping("/empresa/{empresaId}/ranking/paradas")
    public ResponseEntity<List<OnibusResponseDTO>> rankingPorParadas(@PathVariable Long empresaId) {
        return ResponseEntity.ok(transporteService.buscarRankingPorParadas(empresaId).stream()
                .map(OnibusResponseDTO::fromEntity)
                .collect(Collectors.toList()));
    }

    // ===== TRATAMENTO DE EXCEÇÕES =====

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<String> handleIllegalArgument(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(ex.getMessage());
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<String> handleIllegalState(IllegalStateException ex) {
        return ResponseEntity.badRequest().body(ex.getMessage());
    }

    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<String> handleEntityNotFound(EntityNotFoundException ex) {
        return ResponseEntity.notFound().build();
    }
}