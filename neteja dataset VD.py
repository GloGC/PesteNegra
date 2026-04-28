import pandas as pd

# 1. Carregar el dataset
# Com que és un .txt però té format CSV (separat per comes), usem read_csv
ruta_fitxer = 'Historical_plague_outbreaks.txt'
df = pd.read_csv(ruta_fitxer)

# 2. Neteja bàsica
# Eliminar files completament duplicades
df = df.drop_duplicates()

# Eliminar files on falti l'any del brot (si n'hi hagués)
df = df.dropna(subset=['Year_of_Outbreak'])

# Convertir la columna d'anys a format numèric per evitar errors de filtrat
# 'coerce' convertirà qualsevol valor estrany en NaN, que després podem filtrar
df['Year_of_Outbreak'] = pd.to_numeric(df['Year_of_Outbreak'], errors='coerce')

# Tornem a eliminar els possibles NaN generats en el pas anterior
df = df.dropna(subset=['Year_of_Outbreak'])

# 3. Aplicar el filtre dels anys (entre 1346 i 1353, ambdós inclosos)
df_filtrat = df[(df['Year_of_Outbreak'] >= 1346) & (df['Year_of_Outbreak'] <= 1353)]

# 4. (Opcional) Ordenar cronològicament i per ubicació
df_filtrat = df_filtrat.sort_values(by=['Year_of_Outbreak', 'Location'])

# Mostrar quantes files han quedat després del filtre
print(f"Nombre de registres entre 1346 i 1353: {len(df_filtrat)}")

# Mostrar les primeres files del dataset netejat
print(df_filtrat.head())

# 5. Guardar el resultat netejat en un nou fitxer CSV
df_filtrat.to_csv('outbreaks_pesta_negra.csv', index=False)