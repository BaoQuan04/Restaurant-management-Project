package com.project.restaurant.configuration;

import com.project.restaurant.domain.entities.TableEntity;
import com.project.restaurant.domain.entities.TableTypeEntity;
import com.project.restaurant.domain.entities.UserEntity;
import com.project.restaurant.domain.enumEntity.TableStatus;
import com.project.restaurant.domain.enumEntity.TableStyle;
import com.project.restaurant.domain.enumEntity.UserRole;
import com.project.restaurant.repositories.TableRepository;
import com.project.restaurant.repositories.TableTypeRepository;
import com.project.restaurant.repositories.UserRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.ArrayList;
import java.util.List;

@Configuration
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Slf4j
public class ApplicationInitConfig {

    PasswordEncoder passwordEncoder;
    TableTypeRepository tableTypeRepository;
    TableRepository tableRepository;

    @Bean
    ApplicationRunner applicationRunner(UserRepository userRepository) {
        return args -> {
            if (userRepository.findByUserName("admin") == null) {
                UserEntity user = UserEntity.builder()
                        .userName("admin")
                        .displayName("ADMIN")
                        .password(passwordEncoder.encode("admin"))
                        .role(UserRole.ADMIN)
                        .validToOrder(true)
                        .validToReserve(true)
                        .build();

                userRepository.save(user);

                log.warn("admin user has been created with default password : admin, please change it later !");
            }

            for (TableStyle style : TableStyle.values()) {
                if (!tableTypeRepository.existsByTableStyle(style)) {
                    TableTypeEntity tableTypeEntity = TableTypeEntity.builder()
                            .tableStyle(style)
                            .additionalFee(getDefaultPrice(style))
                            .build();
                    tableTypeRepository.save(tableTypeEntity);
                    log.info("Table type {} has been initialized with price: {}", style, tableTypeEntity.getAdditionalFee());
                }
            }

            if(!tableRepository.existsByTableName("N-01")){
                initTable();
            }

            // Tạo tài khoản bàn mặc định (table_N-01, table_S-01, ...) sau khi bàn đã init
            for (TableEntity table : tableRepository.findAll()) {
                String tableUsername = "table_" + table.getTableName();
                if (userRepository.findByUserName(tableUsername) == null) {
                    UserEntity tableAccount = UserEntity.builder()
                            .userName(tableUsername)
                            .displayName("Bàn " + table.getTableName())
                            .password(passwordEncoder.encode("table123"))
                            .role(UserRole.CUSTOMER)
                            .validToOrder(true)
                            .validToReserve(true)
                            .build();
                    userRepository.save(tableAccount);
                    log.info("Table account created: {}", tableUsername);
                }
            }

        };

    }

    private void initTable(){
        List<TableEntity> tableToUpdate = new ArrayList<>();

        //khoi tao ban STANDARD - (NORMAL)
        for(int i = 1; i <= 9; i++){
            TableTypeEntity tableType = tableTypeRepository.findByTableStyle(TableStyle.STANDARD);
            String tableName = "N-0" + Integer.toString(i);
            Long maxSlot = 0L;
            if(i >= 8){
                maxSlot = 8L;
            }else maxSlot = 4L;


            TableEntity table = TableEntity.
                    builder()
                    .tableName(tableName)
                    .maxSlot(maxSlot)
                    .tableStatus(TableStatus.AVAILABLE)
                    .tableType(tableType)
                    .build();

            tableToUpdate.add(table);
        }

        //khoi tao ban SPECIAL
        for(int i = 1; i <= 5; i++){
            TableTypeEntity tableType = tableTypeRepository.findByTableStyle(TableStyle.SPECIAL);
            String tableName = "S-0" + Integer.toString(i);
            Long maxSlot = 8L;

            TableEntity table = TableEntity.
                    builder()
                    .tableName(tableName)
                    .maxSlot(maxSlot)
                    .tableStatus(TableStatus.AVAILABLE)
                    .tableType(tableType)
                    .build();

            tableToUpdate.add(table);
        }

        //khoi tao ban VIP
        for(int i = 1; i <= 6; i++){
            TableTypeEntity tableType = tableTypeRepository.findByTableStyle(TableStyle.VIP);
            String tableName = "V-0" + Integer.toString(i);
            Long maxSlot = 0L;
            if(i >= 5){
                maxSlot = 4L;
            }else maxSlot = 8L;


            TableEntity table = TableEntity.
                    builder()
                    .tableName(tableName)
                    .maxSlot(maxSlot)
                    .tableStatus(TableStatus.AVAILABLE)
                    .tableType(tableType)
                    .build();

            tableToUpdate.add(table);
        }

        tableRepository.saveAll(tableToUpdate);
    }


    private Double getDefaultPrice(TableStyle style) {
        return switch (style) {
            case VIP -> 1.2;
            case SPECIAL -> 1.1;
            case STANDARD -> 1.0;
            default -> 1.0;
        };
    }
}
