import csv

arxiu_entrada = 'Historical_plague_outbreaks.txt'
arxiu_sortida = 'outbreaks_pesta_negra.csv'

files_vistes = set()
dades_filtrades = []

# CANVI AQUÍ: Hem canviat l'encoding a 'latin-1' perquè pugui llegir caràcters com la 'ñ' i els accents
with open(arxiu_entrada, mode='r', encoding='latin-1') as f_in:
    lector = csv.DictReader(f_in)
    
    for fila in lector:
        any_str = fila.get('Year_of_Outbreak', '').strip()
        
        if not any_str.isdigit():
            continue 
            
        any_brot = int(any_str)
        
        if 1346 <= any_brot <= 1353:
            identificador_fila = tuple(fila.items())
            
            if identificador_fila not in files_vistes:
                files_vistes.add(identificador_fila)
                dades_filtrades.append(fila)

if dades_filtrades:
    noms_columnes = dades_filtrades[0].keys()
    
    # Per a l'arxiu de sortida, és molt recomanable desar-ho ja net en 'utf-8' per a futurs usos
    with open(arxiu_sortida, mode='w', encoding='utf-8', newline='') as f_out:
        escriptor = csv.DictWriter(f_out, fieldnames=noms_columnes)
        escriptor.writeheader()
        escriptor.writerows(dades_filtrades)

print(f"Procés acabat. S'han guardat {len(dades_filtrades)} registres únics.")