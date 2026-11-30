package dev.athos.monitor_catraca.repository;

import dev.athos.monitor_catraca.model.EstatisticasTrajeto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface EstatisticasTrajetoRepository extends JpaRepository<EstatisticasTrajeto, Long> {

    List<EstatisticasTrajeto> findByOnibusIdOrderByInicioTrajetoDesc(Long onibusId);

    Page<EstatisticasTrajeto> findByOnibusId(Long onibusId, Pageable pageable);

    List<EstatisticasTrajeto> findByFimTrajetoIsNotNullOrderByInicioTrajetoDesc();

    List<EstatisticasTrajeto> findByOnibusIdAndFimTrajetoIsNull(Long onibusId);

    long countByOnibusId(Long onibusId);
}