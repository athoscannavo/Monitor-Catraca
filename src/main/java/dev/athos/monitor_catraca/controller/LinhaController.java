package dev.athos.monitor_catraca.controller;

import dev.athos.monitor_catraca.dto.LinhaResponseDTO;
import dev.athos.monitor_catraca.repository.LinhaRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/linhas")
public class LinhaController {

    private final LinhaRepository linhaRepository;

    public LinhaController(LinhaRepository linhaRepository) {
        this.linhaRepository = linhaRepository;
    }

    /**
     * Retorna todas as linhas cadastradas ordenadas alfabeticamente.
     * Inclui a contagem de ônibus vinculados a cada linha.
     */
    @GetMapping
    public ResponseEntity<List<LinhaResponseDTO>> listarTodas() {
        List<LinhaResponseDTO> dtos = linhaRepository.findAllWithOnibusCount();
        return ResponseEntity.ok(dtos);
    }
}
