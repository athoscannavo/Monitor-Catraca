package dev.athos.monitor_catraca.controller;

import dev.athos.monitor_catraca.dto.EmpresaResponseDTO;
import dev.athos.monitor_catraca.model.Empresa;
import dev.athos.monitor_catraca.repository.EmpresaRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/empresas")
public class EmpresaController {

    private final EmpresaRepository empresaRepository;

    public EmpresaController(EmpresaRepository empresaRepository) {
        this.empresaRepository = empresaRepository;
    }

    @GetMapping
    public ResponseEntity<List<EmpresaResponseDTO>> listarTodas() {
        return ResponseEntity.ok(empresaRepository.findAll().stream()
                .map(EmpresaResponseDTO::fromEntity)
                .collect(Collectors.toList()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<EmpresaResponseDTO> buscarPorId(@PathVariable Long id) {
        return empresaRepository.findById(id)
                .map(EmpresaResponseDTO::fromEntity)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<EmpresaResponseDTO> criar(@RequestBody Empresa empresa) {
        if (empresaRepository.existsByNome(empresa.getNome())) {
            return ResponseEntity.badRequest().body(null);
        }
        if (empresa.getCnpj() != null && empresaRepository.existsByCnpj(empresa.getCnpj())) {
            return ResponseEntity.badRequest().body(null);
        }
        return ResponseEntity.ok(EmpresaResponseDTO.fromEntity(empresaRepository.save(empresa)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<EmpresaResponseDTO> atualizar(@PathVariable Long id, @RequestBody Empresa empresa) {
        return empresaRepository.findById(id)
                .map(existing -> {
                    existing.setNome(empresa.getNome());
                    existing.setCnpj(empresa.getCnpj());
                    existing.setLimiteOnibusAtivos(empresa.getLimiteOnibusAtivos());
                    existing.setLimiteOnibusTotal(empresa.getLimiteOnibusTotal());
                    existing.setAtiva(empresa.getAtiva());
                    return ResponseEntity.ok(EmpresaResponseDTO.fromEntity(empresaRepository.save(existing)));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletar(@PathVariable Long id) {
        return empresaRepository.findById(id)
                .map(e -> {
                    empresaRepository.delete(e);
                    return ResponseEntity.ok().<Void>build();
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<String> handleIllegalArgument(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(ex.getMessage());
    }

    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<String> handleEntityNotFound(EntityNotFoundException ex) {
        return ResponseEntity.notFound().build();
    }
}