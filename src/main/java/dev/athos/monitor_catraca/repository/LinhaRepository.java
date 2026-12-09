package dev.athos.monitor_catraca.repository;

import dev.athos.monitor_catraca.model.Linha;
import dev.athos.monitor_catraca.dto.LinhaResponseDTO;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface LinhaRepository extends JpaRepository<Linha, Long> {

    @Query("SELECT l FROM Linha l ORDER BY l.nome ASC")
    List<Linha> findAllOrderByNomeAsc();

    @Query("SELECT l FROM Linha l WHERE l.codigo ILIKE %:termo% OR l.nome ILIKE %:termo% ORDER BY l.nome ASC")
    List<Linha> findByCodigoOrNomeContaining(@Param("termo") String termo);

    boolean existsByCodigo(String codigo);

    @Query("SELECT new dev.athos.monitor_catraca.dto.LinhaResponseDTO(l.id, l.codigo, l.nome, COUNT(o)) FROM Linha l LEFT JOIN l.onibus o GROUP BY l.id, l.codigo, l.nome ORDER BY l.nome ASC")
    List<LinhaResponseDTO> findAllWithOnibusCount();
}
