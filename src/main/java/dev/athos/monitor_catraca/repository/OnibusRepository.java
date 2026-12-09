package dev.athos.monitor_catraca.repository;

import dev.athos.monitor_catraca.model.Onibus;
import dev.athos.monitor_catraca.model.StatusOnibus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface OnibusRepository extends JpaRepository<Onibus, Long> {

    List<Onibus> findAllByOrderByPrefixoAsc();

    @Query("SELECT o FROM Onibus o LEFT JOIN FETCH o.paradaAtual LEFT JOIN FETCH o.linhaObj ORDER BY o.prefixo ASC")
    List<Onibus> findAllWithParadaAtualByOrderByPrefixoAsc();

    Optional<Onibus> findByPrefixo(String prefixo);

    @Query("SELECT o FROM Onibus o LEFT JOIN FETCH o.paradaAtual WHERE o.empresa.id = :empresaId ORDER BY o.prefixo ASC")
    List<Onibus> findByEmpresaId(@Param("empresaId") Long empresaId);

    @Query("SELECT o FROM Onibus o LEFT JOIN FETCH o.paradaAtual WHERE o.empresa.id = :empresaId AND o.status = :status ORDER BY o.prefixo ASC")
    List<Onibus> findByEmpresaIdAndStatus(@Param("empresaId") Long empresaId, @Param("status") StatusOnibus status);

    List<Onibus> findByStatus(StatusOnibus status);

    long countByEmpresaIdAndStatus(Long empresaId, StatusOnibus status);

    long countByEmpresaId(Long empresaId);

    long countByStatus(StatusOnibus status);

    List<Onibus> findByStatusNot(StatusOnibus status);

    @Query("SELECT COUNT(o) FROM Onibus o WHERE o.linha = :linha")
    long countByLinha(@Param("linha") String linha);

    @Query("SELECT o FROM Onibus o LEFT JOIN FETCH o.paradaAtual WHERE o.empresa.id = :empresaId ORDER BY o.contadorDanosSuperlotacao DESC")
    List<Onibus> findByEmpresaOrderByDanosDesc(@Param("empresaId") Long empresaId);

    @Query("SELECT o FROM Onibus o LEFT JOIN FETCH o.paradaAtual WHERE o.empresa.id = :empresaId ORDER BY o.totalPassageirosMinuto DESC")
    List<Onibus> findByEmpresaOrderByPassageirosMinutoDesc(@Param("empresaId") Long empresaId);

    @Query("SELECT o FROM Onibus o LEFT JOIN FETCH o.paradaAtual WHERE o.empresa.id = :empresaId ORDER BY o.prefixo ASC")
    List<Onibus> findByEmpresaOrderByPrefixoAsc(@Param("empresaId") Long empresaId);

    @Query("SELECT o FROM Onibus o LEFT JOIN FETCH o.paradaAtual WHERE o.empresa.id = :empresaId ORDER BY o.id ASC")
    List<Onibus> findByEmpresaOrderByIdAsc(@Param("empresaId") Long empresaId);

    @Query("SELECT o FROM Onibus o LEFT JOIN FETCH o.paradaAtual WHERE o.empresa.id = :empresaId ORDER BY SIZE(o.paradas) DESC")
    List<Onibus> findByEmpresaOrderByParadasDesc(@Param("empresaId") Long empresaId);

    @Query("SELECT o FROM Onibus o LEFT JOIN FETCH o.paradaAtual WHERE o.status = :status ORDER BY o.prefixo ASC")
    List<Onibus> findByStatusOrderByPrefixoAsc(@Param("status") StatusOnibus status);

    Page<Onibus> findByEmpresaId(Long empresaId, Pageable pageable);

    Page<Onibus> findByEmpresaIdAndStatus(Long empresaId, StatusOnibus status, Pageable pageable);
}