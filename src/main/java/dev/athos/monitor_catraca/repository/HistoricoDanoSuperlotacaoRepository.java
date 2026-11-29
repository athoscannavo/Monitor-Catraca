package dev.athos.monitor_catraca.repository;

import dev.athos.monitor_catraca.model.HistoricoDanoSuperlotacao;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface HistoricoDanoSuperlotacaoRepository extends JpaRepository<HistoricoDanoSuperlotacao, Long> {

    List<HistoricoDanoSuperlotacao> findByOnibusIdOrderByDataHoraDesc(Long onibusId);

    Page<HistoricoDanoSuperlotacao> findByOnibusId(Long onibusId, Pageable pageable);

    List<HistoricoDanoSuperlotacao> findByDataHoraBetweenOrderByDataHoraDesc(LocalDateTime inicio, LocalDateTime fim);

    long countByOnibusId(Long onibusId);
}