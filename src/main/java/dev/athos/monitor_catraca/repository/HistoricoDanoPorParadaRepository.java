package dev.athos.monitor_catraca.repository;

import dev.athos.monitor_catraca.model.HistoricoDanoPorParada;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface HistoricoDanoPorParadaRepository extends JpaRepository<HistoricoDanoPorParada, Long> {

    List<HistoricoDanoPorParada> findByOnibusIdOrderByDataHoraDesc(Long onibusId);

    Page<HistoricoDanoPorParada> findByOnibusId(Long onibusId, Pageable pageable);

    List<HistoricoDanoPorParada> findByParadaIdOrderByDataHoraDesc(Long paradaId);

    List<HistoricoDanoPorParada> findByDataHoraBetweenOrderByDataHoraDesc(LocalDateTime inicio, LocalDateTime fim);

    long countByParadaId(Long paradaId);
}