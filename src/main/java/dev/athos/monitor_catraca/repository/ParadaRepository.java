package dev.athos.monitor_catraca.repository;

import dev.athos.monitor_catraca.model.Parada;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ParadaRepository extends JpaRepository<Parada, Long> {

    List<Parada> findByOnibusIdOrderByOrdemAsc(Long onibusId);

    Optional<Parada> findByOnibusIdAndOrdem(Long onibusId, Integer ordem);

    long countByOnibusId(Long onibusId);

    void deleteByOnibusId(Long onibusId);
}