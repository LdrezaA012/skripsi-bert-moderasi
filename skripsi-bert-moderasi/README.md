# Implementasi BERT untuk Deteksi Komentar Promosi Judi Online di YouTube

Repositori ini berisi kumpulan kode program penting yang digunakan dalam penelitian skripsi.

## Struktur Repositori
1. **1_pelatihan_model_bert/**: Berisi file notebook (.ipynb) proses eksperimen, pra-pemrosesan data, dan pelatihan (*fine-tuning*) model IndoBERT.
2. **2_sistem_ekstensi_dan_api/**: Berisi skrip utama API backend (`main.py`) serta kode sumber ekstensi Google Chrome untuk melakukan moderasi/penyembunyian komentar secara otomatis.

*Catatan: File bobot model (.safetensors) tidak disertakan dalam repositori ini karena ukurannya yang besar dan model saat ini sudah dijalankan secara online pada Hugging Face Spaces.*