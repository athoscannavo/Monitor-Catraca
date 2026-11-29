package dev.athos.monitor_catraca.controller;

import dev.athos.monitor_catraca.dto.EmpresaResponseDTO;
import dev.athos.monitor_catraca.model.Empresa;
import dev.athos.monitor_catraca.repository.EmpresaRepository;
import dev.athos.monitor_catraca.service.TransporteService;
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
    private final TransporteService transporteService;

    public EmpresaController(EmpresaRepository empresaRepository, TransporteService transporteService) {
        this.empresaRepository = empresaRepository;
        this.transporteService = transporteService;
    }

    @GetMapping
    public ResponseEntity<List<EmpresaResponseDTO>> listarTodas() {
        return ResponseEntity.ok(empresaRepository.findAll().stream()
                .map(e -> EmpresaResponseDTO.fromEntityWithCounts(
                        e,
                        transporteService.contarAtivosPorEmpresa(e.getId()),
                        transporteService.contarTotalPorEmpresa(e.getId())
                ))
                .collect(Collectors.toList()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<EmpresaResponseDTO> buscarPorId(@PathVariable Long id) {
        return empresaRepository.findById(id)
                .map(e -> EmpresaResponseDTO.fromEntityWithCounts(
                        e,
                        transporteService.contarAtivosPorEmpresa(e.getId()),
                        transporteService.contarTotalPorEmpresa(e.getId())
                ))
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
        Empresa salva = empresaRepository.save(empresa);
        return ResponseEntity.ok(EmpresaResponseDTO.fromEntityWithCounts(
                salva,
                transporteService.contarAtivosPorEmpresa(salva.getId()),
                transporteService.contarTotalPorEmpresa(salva.getId())
        ));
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
                    Empresa salva = empresaRepository.save(existing);
                    return ResponseEntity.ok(EmpresaResponseDTO.fromEntityWithCounts(
                            salva,
                            transporteService.contarAtivosPorEmpresa(salva.getId()),
                            transporteService.contarTotalPorEmpresa(salva.getId())
                    ));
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