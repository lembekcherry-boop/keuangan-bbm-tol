
/* ==========================================
   KEUANGAN BBM & E-TOLL
   PUSAT PENGEMBANGAN SUMBER DAYA MANUSIA BKN
   PERIODE OTOMATIS MULAI JANUARI 2027
========================================== */

const STORAGE_KEY = "keuangan_bbm_toll_2027_v1";
const NOPOL_STORAGE_KEY = "daftar_nopol_bbm_v1";
const NOPOL_MIGRATION_KEY = "daftar_nopol_migrasi_v1";

// ==========================================
// KONEKSI SUPABASE
// ==========================================

const SUPABASE_URL = "https://aqdystawarrksexuapvx.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_EgjL9NFNrPDpFyCX4gsCAg_VGUWjn_N";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

let userAktif = null;
let sedangSinkronisasi = false;
let daftarParkir = [];
let daftarDanaTaktis = [];

const TAHUN_MULAI = 2027;
const PERIODE_MULAI = "2027-01";

const daftarKartu = [
    {
        id: "kartu1",
        nama: "E-Toll Kendaraan Operasional Kapusbang"
    },
    {
        id: "kartu2",
        nama: "E-Toll Kendaraan Operasional 1"
    },
    {
        id: "kartu3",
        nama: "E-Toll Kendaraan Operasional 2"
    }
];

/* ==========================================
   TANGGAL DAN PERIODE OTOMATIS
========================================== */

function tanggalHariIni() {
    const sekarang = new Date();

    const tahun = sekarang.getFullYear();
    const bulan = String(sekarang.getMonth() + 1).padStart(2, "0");
    const tanggal = String(sekarang.getDate()).padStart(2, "0");

    return `${tahun}-${bulan}-${tanggal}`;
}

function periodeHariIni() {
    const sekarang = new Date();

    let tahun = sekarang.getFullYear();
    let bulan = String(sekarang.getMonth() + 1).padStart(2, "0");

    const periode = `${tahun}-${bulan}`;

    // Aplikasi mulai digunakan Januari 2027.
    // Sebelum periode tersebut, gunakan Januari 2027.
    if (periode < PERIODE_MULAI) {
        return PERIODE_MULAI;
    }

    return periode;
}

function tanggalDefault() {
    const hariIni = tanggalHariIni();

    // Sebelum aplikasi dimulai, tanggal default 1 Januari 2027.
    if (hariIni < "2027-01-01") {
        return "2027-01-01";
    }

    return hariIni;
}

function aturPeriodeAwal() {
    const periode = periodeHariIni();

    const filterDashboard =
        document.getElementById("filterDashboard");

    const filterRiwayat =
        document.getElementById("filterRiwayat");

    const filterLaporan =
        document.getElementById("filterLaporan");

    if (filterDashboard) {
        filterDashboard.value = periode;
    }

    if (filterRiwayat) {
        filterRiwayat.value = periode;
    }

    if (filterLaporan) {
        filterLaporan.value = periode;
    }

    return periode;
}

let bulanAktif = periodeHariIni();

/* ==========================================
   DATA TRANSAKSI DAN NOPOL
========================================== */

let transaksi = JSON.parse(
    localStorage.getItem(STORAGE_KEY) || "[]"
);

let daftarNopol = JSON.parse(
    localStorage.getItem(NOPOL_STORAGE_KEY) || "[]"
);

/* ==========================================
   MIGRASI NOPOL LAMA SATU KALI
========================================== */

if (!localStorage.getItem(NOPOL_MIGRATION_KEY)) {
    transaksi.forEach(t => {
        if (t.jenis === "bbm" && t.nopol) {
            const nopol = String(t.nopol).toUpperCase().trim();

            if (nopol && !daftarNopol.includes(nopol)) {
                daftarNopol.push(nopol);
            }
        }
    });

    localStorage.setItem(NOPOL_MIGRATION_KEY, "selesai");
}

function simpanDaftarNopol() {
    localStorage.setItem(
        NOPOL_STORAGE_KEY,
        JSON.stringify(daftarNopol)
    );
}

simpanDaftarNopol();

/* ==========================================
   FORMAT RUPIAH DAN TANGGAL
========================================== */

function rupiah(angka) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(Number(angka) || 0);
}

function namaBulan(periode) {
    const [tahun, bulan] = periode.split("-");

    const tanggal = new Date(
        Number(tahun),
        Number(bulan) - 1,
        1
    );

    return tanggal.toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric"
    });
}

function formatTanggal(tanggal) {
    if (!tanggal) return "-";

    const bagian = tanggal.split("-");

    return `${bagian[2]}/${bagian[1]}/${bagian[0]}`;
}

function escapeHTML(teks) {
    return String(teks || "").replace(/[&<>"']/g, karakter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[karakter]);
}

function namaJenis(jenis) {
    const daftar = {
        penerimaan: "Penerimaan Dana",
        bbm: "Pengeluaran BBM",
        toll: "Pengeluaran E-Toll"
    };

    return daftar[jenis] || jenis;
}

function simpanData() {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(transaksi)
    );
}

/* ==========================================
   PERHITUNGAN BIAYA ADMIN E-TOLL
========================================== */

function biayaAdminToll(t) {
    return Number(t.biayaAdmin) || 0;
}

function totalPengeluaranToll(t) {
    return Number(t.nominal) + biayaAdminToll(t);
}

/* ==========================================
   PENGELOLAAN NOMOR POLISI
========================================== */

function tampilkanPilihanNopol() {
    const pilihan = [
        {
            id: "nopolBBM",
            placeholder: "Pilih Nomor Polisi"
        },
        {
            id: "nopolParkir",
            placeholder: "Pilih Nomor Polisi"
        }
    ];

    pilihan.forEach(item => {
        const select = document.getElementById(item.id);

        if (!select) return;

        const pilihanLama = select.value;

        select.innerHTML =
            `<option value="">${item.placeholder}</option>`;

        daftarNopol.forEach(nopol => {
            const option = document.createElement("option");

            option.value = nopol;
            option.textContent = nopol;

            select.appendChild(option);
        });

        if (daftarNopol.includes(pilihanLama)) {
            select.value = pilihanLama;
        }
    });
}

function tampilkanDaftarNopol() {
    const tempat = document.getElementById("daftarNopolBBM");

    if (!tempat) return;

    tempat.innerHTML = "";

    if (daftarNopol.length === 0) {
        tempat.innerHTML = "<p>Belum ada Nopol terdaftar.</p>";
        return;
    }

    daftarNopol.forEach(nopol => {
        const baris = document.createElement("div");

        baris.style.cssText =
            "display:flex;justify-content:space-between;" +
            "align-items:center;padding:9px 12px;" +
            "margin-bottom:7px;background:#F3F5F6;" +
            "border-radius:8px;gap:10px";

        const nama = document.createElement("strong");
        nama.textContent = nopol;

        const tombol = document.createElement("button");

        tombol.type = "button";
        tombol.className = "btn-delete";
        tombol.textContent = "Hapus";

        tombol.addEventListener("click", function() {
            hapusNopol(nopol);
        });

        baris.appendChild(nama);
        baris.appendChild(tombol);

        tempat.appendChild(baris);
    });
}

function tambahNopol() {
    const input = document.getElementById("inputNopolBaru");

    if (!input) {
        alert("Kolom input Nopol tidak ditemukan.");
        return;
    }

    const nopol = input.value.trim().toUpperCase();

    if (!nopol) {
        alert("Masukkan nomor polisi kendaraan.");
        input.focus();
        return;
    }

    if (daftarNopol.includes(nopol)) {
        alert("Nomor polisi tersebut sudah terdaftar.");
        return;
    }

    daftarNopol.push(nopol);
    daftarNopol.sort();

    simpanDaftarNopol();

    tampilkanPilihanNopol();
    tampilkanDaftarNopol();

    input.value = "";

    const select = document.getElementById("nopolBBM");

    if (select) {
        select.value = nopol;
    }

    alert("Nopol " + nopol + " berhasil disimpan!");
}

function hapusNopol(nopol) {
    if (!confirm("Hapus Nopol " + nopol + " dari daftar pilihan?")) {
        return;
    }

    daftarNopol = daftarNopol.filter(item => item !== nopol);

    simpanDaftarNopol();

    tampilkanPilihanNopol();
    tampilkanDaftarNopol();

    alert("Nopol berhasil dihapus dari daftar.");
}


/* ==========================================
   NAVIGASI MENU
========================================== */

function bukaHalaman(id, tombol) {
    document.querySelectorAll(".halaman").forEach(halaman => {
        halaman.classList.remove("aktif");
    });

    document.querySelectorAll(".menu-item").forEach(menu => {
        menu.classList.remove("active");
    });

    const halamanTujuan = document.getElementById(id);

    if (halamanTujuan) {
        halamanTujuan.classList.add("aktif");
    }

    if (tombol) {
        tombol.classList.add("active");
    }

    const judul = {
        dashboard: "Dashboard",
        penerimaan: "Penerimaan Dana",
        bbm: "Pengeluaran BBM",
        parkir: "Pengeluaran Parkir",
        lembur: "Lembur Driver",
        pemasukanTaktis: "Pemasukan Dana Taktis",
        toll: "Top Up E-Toll",
        kartu: "Data Kartu E-Toll",
        nopol: "Data Nopol Kendaraan",
        riwayat: "Riwayat Transaksi",
        laporan: "Laporan Bulanan"
    };

    const judulHalaman = document.getElementById("judulHalaman");

    if (judulHalaman) {
        judulHalaman.textContent = judul[id] || "Dashboard";
    }

    if (id === "dashboard") tampilkanDashboard();

    if (id === "bbm") {
        tampilkanPilihanNopol();
    }

    if (id === "parkir") {
        tampilkanPilihanNopol();

        const tanggalParkir =
            document.getElementById("tanggalParkir");

        if (tanggalParkir && !tanggalParkir.value) {
            tanggalParkir.value = tanggalDefault();
        }

        tampilkanRiwayatParkir();
    }

    if (id === "lembur") {
        const tanggalLembur =
            document.getElementById("tanggalLembur");

        if (tanggalLembur && !tanggalLembur.value) {
            tanggalLembur.value = tanggalDefault();
        }

        tampilkanRiwayatLembur();
    }
    if (id === "pemasukanTaktis") {
    const tanggalPemasukan =
        document.getElementById("tanggalPemasukanTaktis");

    if (tanggalPemasukan && !tanggalPemasukan.value) {
        tanggalPemasukan.value = tanggalDefault();
    }

    tampilkanRiwayatPemasukanTaktis();
    hitungSaldoDanaTaktis();
    }

    if (id === "nopol") {
        tampilkanDaftarNopol();
    }

    if (id === "kartu") tampilkanKartu();

    if (id === "riwayat") tampilkanRiwayat();

    if (id === "laporan") tampilkanLaporan();
}



/* ==========================================
   LOGIN ADMIN DAN SINKRONISASI SUPABASE
========================================== */

// Menampilkan aplikasi setelah login berhasil
function tampilkanAplikasi() {
    document.body.classList.remove("belum-login");

    document.getElementById("halamanLogin").style.display = "none";

    document.querySelector(".app-container").style.display = "flex";
}

// Menampilkan halaman login
function tampilkanLogin() {
    document.body.classList.add("belum-login");

    document.getElementById("halamanLogin").style.display = "flex";

    document.querySelector(".app-container").style.display = "none";
}

// Sinkronisasi transaksi ke Supabase
async function sinkronkanTransaksiKeCloud() {
    if (!userAktif || sedangSinkronisasi) return;

    const dataCloud = transaksi.map(t => ({
        user_id: userAktif.id,
        id: String(t.id),
        tanggal: t.tanggal,
        jenis: t.jenis,
        data: t
    }));

    if (dataCloud.length > 0) {
        const { error } = await supabaseClient
            .from("transaksi")
            .upsert(dataCloud, {
                onConflict: "user_id,id"
            });

        if (error) throw error;
    }

    // Hapus data cloud yang sudah dihapus dari aplikasi
    const { data: semuaData, error: errorBaca } =
        await supabaseClient
            .from("transaksi")
            .select("id");

    if (errorBaca) throw errorBaca;

    const idLokal = transaksi.map(t => String(t.id));

    for (const item of (semuaData || [])) {
        if (!idLokal.includes(String(item.id))) {
            const { error } = await supabaseClient
                .from("transaksi")
                .delete()
                .eq("id", item.id);

            if (error) throw error;
        }
    }
}

// Sinkronisasi daftar Nopol ke Supabase
async function sinkronkanNopolKeCloud() {
    if (!userAktif || sedangSinkronisasi) return;

    const dataCloud = daftarNopol.map(nopol => ({
        user_id: userAktif.id,
        nopol: nopol
    }));

    if (dataCloud.length > 0) {
        const { error } = await supabaseClient
            .from("data_nopol")
            .upsert(dataCloud, {
                onConflict: "user_id,nopol"
            });

        if (error) throw error;
    }

    const { data: semuaNopol, error: errorBaca } =
        await supabaseClient
            .from("data_nopol")
            .select("nopol");

    if (errorBaca) throw errorBaca;

    for (const item of (semuaNopol || [])) {
        if (!daftarNopol.includes(item.nopol)) {
            const { error } = await supabaseClient
                .from("data_nopol")
                .delete()
                .eq("nopol", item.nopol);

            if (error) throw error;
        }
    }
}

// Mengambil data dari Supabase saat login
async function muatDataDariSupabase() {
    sedangSinkronisasi = true;

    try {
        const { data: dataCloud, error: errorTransaksi } =
            await supabaseClient
                .from("transaksi")
                .select("*")
                .order("tanggal", { ascending: true });

        if (errorTransaksi) throw errorTransaksi;

        if (!dataCloud || dataCloud.length === 0) {
            // Jika cloud kosong, pindahkan data lama dari laptop
            const dataLokal = transaksi.slice();

            sedangSinkronisasi = false;

            if (dataLokal.length > 0) {
                await sinkronkanTransaksiKeCloud();
            }
        } else {
            // Jika cloud sudah berisi data, gunakan data cloud
            transaksi = dataCloud.map(item => item.data);

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(transaksi)
            );
        }

        sedangSinkronisasi = true;

        const { data: nopolCloud, error: errorNopol } =
            await supabaseClient
                .from("data_nopol")
                .select("nopol");

        if (errorNopol) throw errorNopol;

        if (!nopolCloud || nopolCloud.length === 0) {
            const nopolLokal = daftarNopol.slice();

            sedangSinkronisasi = false;

            if (nopolLokal.length > 0) {
                await sinkronkanNopolKeCloud();
            }
        } else {
            daftarNopol = nopolCloud.map(item => item.nopol);

            localStorage.setItem(
                NOPOL_STORAGE_KEY,
                JSON.stringify(daftarNopol)
            );
        }
                // Mengambil data Pengeluaran Parkir dari Supabase
        const { data: parkirCloud, error: errorParkir } =
            await supabaseClient
                .from("pengeluaran_parkir")
                .select("*")
                .order("tanggal", { ascending: true });

        if (errorParkir) throw errorParkir;

        daftarParkir = parkirCloud || [];

        // ==========================================
        // MENGAMBIL DATA DANA TAKTIS
        // ==========================================

        const { data: taktisCloud, error: errorTaktis } =
            await supabaseClient
                .from("dana_taktis")
                .select("*")
                .order("tanggal", { ascending: true });

        if (errorTaktis) throw errorTaktis;

        daftarDanaTaktis = taktisCloud || [];


        sedangSinkronisasi = false;

        simpanDataLokal();
        tampilkanPilihanNopol();
        tampilkanRiwayatParkir();
        tampilkanRiwayatLembur();
        tampilkanRiwayatPemasukanTaktis();
        hitungSaldoDanaTaktis();
        perbaruiAplikasi();
    } catch (error) {
        sedangSinkronisasi = false;
        throw error;
    }
}

// Penyimpanan transaksi lokal dan cloud
function simpanData() {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(transaksi)
    );

    if (userAktif && !sedangSinkronisasi) {
        sinkronkanTransaksiKeCloud().catch(error => {
            console.error("Gagal sinkronisasi transaksi:", error);
            alert("Data tersimpan di laptop, tetapi gagal dikirim ke Supabase. Periksa koneksi internet.");
        });
    }
}

// Penyimpanan Nopol lokal dan cloud
function simpanDaftarNopol() {
    localStorage.setItem(
        NOPOL_STORAGE_KEY,
        JSON.stringify(daftarNopol)
    );

    if (userAktif && !sedangSinkronisasi) {
        sinkronkanNopolKeCloud().catch(error => {
            console.error("Gagal sinkronisasi Nopol:", error);
            alert("Nopol tersimpan di laptop, tetapi gagal dikirim ke Supabase.");
        });
    }
}

// Login Admin
document.getElementById("formLogin")
.addEventListener("submit", async function(e) {
    e.preventDefault();

    const email = document.getElementById("emailAdmin").value.trim();
    const password = document.getElementById("passwordAdmin").value;
    const pesan = document.getElementById("pesanLogin");

    pesan.textContent = "Sedang memeriksa akun...";

    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: email,
        password: password
    });

    if (error) {
        pesan.textContent = "Login gagal. Periksa email dan password.";
        console.error(error);
        return;
    }

    userAktif = data.user;

    try {
        pesan.textContent = "Menghubungkan dan menyinkronkan data...";

        await muatDataDariSupabase();

        tampilkanAplikasi();

        document.getElementById("passwordAdmin").value = "";

        alert("Login berhasil. Data sudah diperiksa.");

    } catch (error) {
        console.error("Gagal memuat data Supabase:", error);

        await supabaseClient.auth.signOut();

        userAktif = null;

        pesan.textContent =
            "Gagal mengambil data Supabase. Periksa koneksi dan pengaturan database.";
    }
});

// Logout Admin
async function logoutAdmin() {
    if (!confirm("Apakah kamu yakin ingin logout?")) return;

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert("Logout gagal: " + error.message);
        return;
    }

    userAktif = null;
    tampilkanLogin();
}

// Periksa sesi login yang masih aktif
async function periksaSesiAdmin() {
    tampilkanLogin();

    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        console.error("Gagal memeriksa sesi:", error);
        return;
    }

    if (data.session) {
        userAktif = data.session.user;

        try {
            await muatDataDariSupabase();
            tampilkanAplikasi();
        } catch (error) {
            console.error(error);
            await supabaseClient.auth.signOut();
            userAktif = null;
            tampilkanLogin();

            document.getElementById("pesanLogin").textContent =
                "Gagal memuat data dari Supabase.";
        }
    }
}

// Penyimpanan lokal tanpa mengirim ulang ke cloud
function simpanDataLokal() {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(transaksi)
    );

    localStorage.setItem(
        NOPOL_STORAGE_KEY,
        JSON.stringify(daftarNopol)
    );
}

// Jalankan pemeriksaan login
periksaSesiAdmin();


/* ==========================================
   PERHITUNGAN KEUANGAN
========================================== */

function hitungKeuangan(periode) {
    const sebelumBulan = transaksi.filter(t =>
        t.tanggal.substring(0, 7) < periode
    );

    const bulanIni = transaksi.filter(t =>
        t.tanggal.substring(0, 7) === periode
    );

    // Saldo awal merupakan akumulasi seluruh transaksi
    // sebelum bulan yang sedang dipilih.

    const saldoAwal = sebelumBulan.reduce((total, t) => {
        if (t.jenis === "penerimaan") {
            return total + Number(t.nominal);
        }

        if (t.jenis === "toll") {
            return total - totalPengeluaranToll(t);
        }

        return total - Number(t.nominal);
    }, 0);

    const penerimaan = bulanIni
        .filter(t => t.jenis === "penerimaan")
        .reduce((total, t) => total + Number(t.nominal), 0);

    const bbm = bulanIni
        .filter(t => t.jenis === "bbm")
        .reduce((total, t) => total + Number(t.nominal), 0);

    const toll = bulanIni
        .filter(t => t.jenis === "toll")
        .reduce((total, t) => total + Number(t.nominal), 0);

    const adminToll = bulanIni
        .filter(t => t.jenis === "toll")
        .reduce((total, t) => total + biayaAdminToll(t), 0);

    const totalPengeluaranToll = toll + adminToll;

    const totalPengeluaran = bbm + totalPengeluaranToll;

    const sisaSaldo =
        saldoAwal + penerimaan - totalPengeluaran;

    return {
        saldoAwal,
        penerimaan,
        bbm,
        toll,
        adminToll,
        totalPengeluaranToll,
        totalPengeluaran,
        sisaSaldo,
        transaksiBulan: bulanIni
    };
}

/* ==========================================
   DASHBOARD
========================================== */

function tampilkanDashboard() {
    const filter = document.getElementById("filterDashboard");

    if (!filter.value) {
        filter.value = periodeHariIni();
    }

    bulanAktif = filter.value;

    const data = hitungKeuangan(bulanAktif);

    document.getElementById("periodeAktif").textContent =
        namaBulan(bulanAktif);

    document.getElementById("namaBulanSaldo").textContent =
        namaBulan(bulanAktif).toUpperCase();

    document.getElementById("saldoAwal").textContent =
        rupiah(data.saldoAwal);

    document.getElementById("totalPenerimaan").textContent =
        rupiah(data.penerimaan);

    document.getElementById("totalBBM").textContent =
        rupiah(data.bbm);

    document.getElementById("totalToll").textContent =
        rupiah(data.totalPengeluaranToll);

    document.getElementById("sisaSaldo").textContent =
        rupiah(data.sisaSaldo);

    tampilkanRingkasanKartu();
}

function tampilkanRingkasanKartu() {
    const tempat = document.getElementById("ringkasanKartu");

    if (!tempat) return;

    tempat.innerHTML = "";

    daftarKartu.forEach(kartu => {
        const saldo = cariSaldoKartu(kartu.id);

        tempat.innerHTML += `
            <div class="toll-card">
                <div class="card-icon">💳</div>
                <h4>${escapeHTML(kartu.nama)}</h4>
                <p>Saldo aktual terakhir yang dicatat</p>
                <strong>${rupiah(saldo)}</strong>
            </div>
        `;
    });
}

/* ==========================================
   SALDO AKTUAL KARTU E-TOLL
========================================== */

function cariSaldoKartu(idKartu) {
    const riwayat = transaksi
        .filter(t =>
            t.jenis === "toll" &&
            t.kartu === idKartu &&
            t.saldoAktual !== null &&
            t.saldoAktual !== undefined
        )
        .sort((a, b) =>
            b.tanggal.localeCompare(a.tanggal) || b.id - a.id
        );

    return riwayat.length > 0
        ? Number(riwayat[0].saldoAktual)
        : 0;
}

/* ==========================================
   PENERIMAAN DANA
========================================== */

document.getElementById("formPenerimaan")
.addEventListener("submit", function(e) {
    e.preventDefault();

    const tanggal =
        document.getElementById("tanggalPenerimaan").value;

    const jenis =
        document.getElementById("jenisPenerimaan").value;

    const nominal =
        Number(document.getElementById("nominalPenerimaan").value);

    const catatan =
        document.getElementById("catatanPenerimaan").value;

    if (!tanggal || nominal <= 0) {
        alert("Mohon lengkapi tanggal dan nominal penerimaan.");
        return;
    }

    transaksi.push({
        id: Date.now(),
        tanggal,
        jenis: "penerimaan",
        keterangan: jenis,
        nominal,
        catatan
    });

    simpanData();

    this.reset();

    document.getElementById("tanggalPenerimaan").value =
        tanggalDefault();

    alert("Penerimaan dana berhasil disimpan.");

    perbaruiAplikasi();
});

/* ==========================================
   PENGELUARAN BBM
========================================== */

document.getElementById("formBBM")
.addEventListener("submit", function(e) {
    e.preventDefault();

    const tanggal =
        document.getElementById("tanggalBBM").value;

    const nopol =
        document.getElementById("nopolBBM").value;

    const jenisBBM =
        document.getElementById("jenisBBM").value;

    const nominal =
        Number(document.getElementById("nominalBBM").value);

    const catatan =
        document.getElementById("catatanBBM").value;

    if (!tanggal || !nopol || !jenisBBM || nominal <= 0) {
        alert("Mohon lengkapi tanggal, Nopol, jenis BBM, dan nominal.");
        return;
    }

    transaksi.push({
        id: Date.now(),
        tanggal,
        jenis: "bbm",
        nopol,
        jenisBBM,
        keterangan: `BBM ${jenisBBM} - ${nopol}`,
        nominal,
        catatan
    });

    simpanData();

    this.reset();

    document.getElementById("tanggalBBM").value =
        tanggalDefault();

    tampilkanPilihanNopol();

    alert("Pengeluaran BBM berhasil disimpan.");

    perbaruiAplikasi();
});

/* ==========================================
   TOP UP E-TOLL + BIAYA ADMIN
========================================== */

document.getElementById("formToll")
.addEventListener("submit", function(e) {
    e.preventDefault();

    const tanggal =
        document.getElementById("tanggalToll").value;

    const kartu =
        document.getElementById("kartuToll").value;

    const nominal =
        Number(document.getElementById("nominalToll").value);

    const inputAdmin =
        document.getElementById("biayaAdminToll");

    const biayaAdmin = inputAdmin
        ? Number(inputAdmin.value) || 0
        : 0;

    const saldoInput =
        document.getElementById("saldoAktualToll").value;

    const saldoAktual = saldoInput === ""
        ? null
        : Number(saldoInput);

    const catatan =
        document.getElementById("catatanToll").value;

    if (
        !tanggal ||
        !kartu ||
        nominal <= 0 ||
        biayaAdmin < 0
    ) {
        alert("Mohon lengkapi tanggal, kartu, nominal dan biaya admin.");
        return;
    }

    const dataKartu = daftarKartu.find(k => k.id === kartu);

    if (!dataKartu) {
        alert("Data kartu E-Toll tidak ditemukan.");
        return;
    }

    transaksi.push({
        id: Date.now(),
        tanggal,
        jenis: "toll",
        kartu,
        keterangan: `Top Up ${dataKartu.nama}`,
        nominal,
        biayaAdmin,
        saldoAktual,
        catatan
    });

    simpanData();

    this.reset();

    document.getElementById("tanggalToll").value =
        tanggalDefault();

    if (inputAdmin) {
        inputAdmin.value = "0";
    }

    alert(
        "Top Up E-Toll berhasil disimpan.\n\n" +
        "Nominal Top Up: " + rupiah(nominal) + "\n" +
        "Biaya Admin: " + rupiah(biayaAdmin) + "\n" +
        "Total Pengeluaran: " +
        rupiah(nominal + biayaAdmin)
    );

    perbaruiAplikasi();
});

/* ==========================================
   DATA KARTU E-TOLL
========================================== */

function tampilkanKartu() {
    const tempat = document.getElementById("daftarKartu");

    if (!tempat) return;

    tempat.innerHTML = "";

    daftarKartu.forEach(kartu => {
        const saldo = cariSaldoKartu(kartu.id);

        const totalTopup = transaksi
            .filter(t =>
                t.jenis === "toll" &&
                t.kartu === kartu.id
            )
            .reduce((total, t) =>
                total + Number(t.nominal), 0
            );

        tempat.innerHTML += `
            <div class="toll-card">
                <div class="card-icon">💳</div>
                <h4>${escapeHTML(kartu.nama)}</h4>
                <p>Total nominal top up tercatat</p>
                <strong>${rupiah(totalTopup)}</strong>
                <p style="margin-top:12px">Saldo aktual terakhir</p>
                <strong>${rupiah(saldo)}</strong>
            </div>
        `;
    });
}

/* ==========================================
   RIWAYAT TRANSAKSI
========================================== */

function tampilkanRiwayat() {
    const filter = document.getElementById("filterRiwayat");

    const periode = filter.value || periodeHariIni();

    const tempat = document.getElementById("tabelRiwayat");

    const data = transaksi
        .filter(t => t.tanggal.substring(0, 7) === periode)
        .sort((a, b) =>
            b.tanggal.localeCompare(a.tanggal) || b.id - a.id
        );

    if (data.length === 0) {
        tempat.innerHTML = `
            <tr>
                <td colspan="5" class="empty-row">
                    Belum ada transaksi pada periode ini.
                </td>
            </tr>
        `;
        return;
    }

    tempat.innerHTML = data.map(t => {
        let jenis = "";

        if (t.jenis === "penerimaan") {
            jenis =
                '<span style="color:#299B72;font-weight:bold">Penerimaan</span>';
        } else if (t.jenis === "bbm") {
            jenis =
                '<span style="color:#D99125;font-weight:bold">BBM</span>';
        } else if (t.jenis === "toll") {
            jenis =
                '<span style="color:#E41458;font-weight:bold">Top Up E-Toll</span>';
        }

        const totalTransaksi = t.jenis === "toll"
            ? totalPengeluaranToll(t)
            : Number(t.nominal);

        const rincianAdmin =
            t.jenis === "toll" && biayaAdminToll(t) > 0
                ? `<br><small>Biaya Admin: ${rupiah(biayaAdminToll(t))}</small>`
                : "";

        return `
            <tr>
                <td>${formatTanggal(t.tanggal)}</td>
                <td>${jenis}</td>
                <td>
                    ${escapeHTML(t.keterangan)}
                    ${rincianAdmin}
                </td>
                <td>${rupiah(totalTransaksi)}</td>
                <td>
                    <button class="btn-delete"
                        onclick="hapusTransaksi(${t.id})">
                        Hapus
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}

function hapusTransaksi(id) {
    if (!confirm("Apakah kamu yakin ingin menghapus transaksi ini?")) {
        return;
    }

    transaksi = transaksi.filter(t => t.id !== id);

    simpanData();

    perbaruiAplikasi();

    alert("Transaksi berhasil dihapus.");
}

/* ==========================================
   LAPORAN BULANAN
========================================== */

function tampilkanLaporan() {
    const filter = document.getElementById("filterLaporan");

    const periode = filter.value || periodeHariIni();

    const data = hitungKeuangan(periode);

    const tempat = document.getElementById("isiLaporan");

    tempat.innerHTML = `
        <h3 style="text-align:center;margin-bottom:20px">
            LAPORAN KEUANGAN BBM DAN E-TOLL
        </h3>

        <p style="text-align:center;margin-bottom:25px">
            Periode ${namaBulan(periode)}
        </p>

        <table>
            <tbody>
                <tr>
                    <td>Saldo Awal</td>
                    <td style="text-align:right">
                        ${rupiah(data.saldoAwal)}
                    </td>
                </tr>

                <tr>
                    <td>Total Penerimaan Dana</td>
                    <td style="text-align:right">
                        ${rupiah(data.penerimaan)}
                    </td>
                </tr>

                <tr>
                    <td>Pengeluaran BBM</td>
                    <td style="text-align:right">
                        ${rupiah(data.bbm)}
                    </td>
                </tr>

                <tr>
                    <td>Nominal Top Up E-Toll</td>
                    <td style="text-align:right">
                        ${rupiah(data.toll)}
                    </td>
                </tr>

                <tr>
                    <td>Biaya Admin E-Toll</td>
                    <td style="text-align:right">
                        ${rupiah(data.adminToll)}
                    </td>
                </tr>

                <tr>
                    <td><strong>Total Pengeluaran E-Toll</strong></td>
                    <td style="text-align:right">
                        <strong>${rupiah(data.totalPengeluaranToll)}</strong>
                    </td>
                </tr>

                <tr>
                    <td><strong>Total Pengeluaran</strong></td>
                    <td style="text-align:right">
                        <strong>${rupiah(data.totalPengeluaran)}</strong>
                    </td>
                </tr>

                <tr style="background:#EAF5FA">
                    <td>
                        <strong>Sisa Saldo ${namaBulan(periode)}</strong>
                    </td>
                    <td style="text-align:right;color:#259DD2">
                        <strong>${rupiah(data.sisaSaldo)}</strong>
                    </td>
                </tr>
            </tbody>
        </table>

        <h4 style="margin:25px 0 12px">
            Rincian Transaksi
        </h4>

        <div class="table-wrapper">
            <table>
                <thead>
                    <tr>
                        <th>Tanggal</th>
                        <th>Jenis</th>
                        <th>Keterangan</th>
                        <th>Nominal</th>
                    </tr>
                </thead>

                <tbody>
                    ${
                        data.transaksiBulan.length
                        ? data.transaksiBulan
                            .slice()
                            .sort((a, b) =>
                                a.tanggal.localeCompare(b.tanggal)
                            )
                            .map(t => {
                                const totalTransaksi =
                                    t.jenis === "toll"
                                        ? totalPengeluaranToll(t)
                                        : Number(t.nominal);

                                const rincianAdmin =
                                    t.jenis === "toll" &&
                                    biayaAdminToll(t) > 0
                                    ? `<br><small>Biaya Admin: ${rupiah(biayaAdminToll(t))}</small>`
                                    : "";

                                return `
                                    <tr>
                                        <td>${formatTanggal(t.tanggal)}</td>
                                        <td>${namaJenis(t.jenis)}</td>
                                        <td>
                                            ${escapeHTML(t.keterangan)}
                                            ${rincianAdmin}
                                        </td>
                                        <td>${rupiah(totalTransaksi)}</td>
                                    </tr>
                                `;
                            }).join("")
                        : '<tr><td colspan="4" class="empty-row">Belum ada transaksi.</td></tr>'
                    }
                </tbody>
            </table>
        </div>
    `;
}

function cetakLaporan() {
    bukaHalaman(
        "laporan",
        document.querySelector('.menu-item[onclick*="laporan"]')
    );

    tampilkanLaporan();

    window.print();
}

/* ==========================================
   PERBARUI APLIKASI
========================================== */

function perbaruiAplikasi() {
    tampilkanDashboard();
    tampilkanKartu();
    tampilkanRiwayat();
    tampilkanLaporan();
    tampilkanPilihanNopol();
    tampilkanDaftarNopol();
}

/* ==========================================
   FILTER BULAN
========================================== */

document.getElementById("filterDashboard")
.addEventListener("change", tampilkanDashboard);

document.getElementById("filterRiwayat")
.addEventListener("change", tampilkanRiwayat);

document.getElementById("filterLaporan")
.addEventListener("change", tampilkanLaporan);

/* ==========================================
   MULAI APLIKASI
========================================== */

// Atur filter Dashboard, Riwayat, dan Laporan
// mengikuti bulan dan tahun komputer.
aturPeriodeAwal();

// Tanggal transaksi mengikuti tanggal komputer.
// Sebelum Januari 2027, tanggal awal tetap 1 Januari 2027.
document.getElementById("tanggalPenerimaan").value =
    tanggalDefault();

document.getElementById("tanggalBBM").value =
    tanggalDefault();

document.getElementById("tanggalToll").value =
    tanggalDefault();

const inputBiayaAdmin =
    document.getElementById("biayaAdminToll");

if (inputBiayaAdmin) {
    inputBiayaAdmin.value = "0";
}

tampilkanPilihanNopol();
tampilkanDaftarNopol();

tampilkanDashboard();
tampilkanKartu();
tampilkanRiwayat();
tampilkanLaporan();
/* ==========================================
   SIMPAN PENGELUARAN PARKIR
========================================== */

document.getElementById("formParkir")
.addEventListener("submit", async function(e) {
    e.preventDefault();

    if (!userAktif) {
        alert("Silakan login terlebih dahulu.");
        return;
    }

    const tanggal =
        document.getElementById("tanggalParkir").value;

    const nopol =
        document.getElementById("nopolParkir").value;

    const nominal =
        Number(document.getElementById("nominalParkir").value);

    if (!tanggal || !nopol || nominal <= 0) {
        alert("Mohon lengkapi tanggal, Nopol, dan nominal Parkir.");
        return;
    }

    const { data, error } = await supabaseClient
        .from("pengeluaran_parkir")
        .insert([{
            user_id: userAktif.id,
            tanggal: tanggal,
            nopol: nopol,
            nominal: nominal
        }])
        .select()
        .single();

    if (error) {
        console.error("Gagal menyimpan Parkir:", error);
        alert("Pengeluaran Parkir gagal disimpan: " + error.message);
        return;
    }

    daftarParkir.push(data);

    this.reset();

    document.getElementById("tanggalParkir").value =
        tanggalDefault();

    tampilkanPilihanNopol();
    tampilkanRiwayatParkir();

    alert("Pengeluaran Parkir berhasil disimpan.");
});
/* ==========================================
   RIWAYAT PENGELUARAN PARKIR
========================================== */


function tampilkanRiwayatParkir() {
    const tempat = document.getElementById("daftarRiwayatParkir");
    const totalTempat = document.getElementById("totalParkir");

    if (!tempat || !totalTempat) return;

    tempat.innerHTML = "";

    let total = 0;

    if (daftarParkir.length === 0) {
        tempat.innerHTML = "<p>Belum ada transaksi parkir.</p>";
        totalTempat.textContent = "Rp0";
        return;
    }

    const dataUrut = [...daftarParkir].sort((a, b) =>
        b.tanggal.localeCompare(a.tanggal)
    );

    dataUrut.forEach(item => {
        total += Number(item.nominal);

        const baris = document.createElement("div");

        baris.style.cssText =
            "display:flex;justify-content:space-between;" +
            "align-items:center;padding:12px;" +
            "margin-bottom:8px;background:#F3F5F6;" +
            "border-radius:8px;gap:10px;flex-wrap:wrap";

        const informasi = document.createElement("div");

        informasi.innerHTML =
            `<strong>${item.nopol}</strong><br>` +
            `<small>${item.tanggal}</small>`;

        const bagianKanan = document.createElement("div");

        bagianKanan.style.cssText =
            "display:flex;align-items:center;gap:12px;";

        const nominal = document.createElement("strong");

        nominal.textContent =
            "Rp" + Number(item.nominal).toLocaleString("id-ID");

        const tombolHapus = document.createElement("button");

        tombolHapus.className = "btn-delete";
        tombolHapus.textContent = "Hapus";
        tombolHapus.type = "button";

        tombolHapus.onclick = function() {
            hapusPengeluaranParkir(item.id);
        };

        bagianKanan.appendChild(nominal);
        bagianKanan.appendChild(tombolHapus);

        baris.appendChild(informasi);
        baris.appendChild(bagianKanan);

        tempat.appendChild(baris);
    });

    totalTempat.textContent =
        "Rp" + total.toLocaleString("id-ID");
}


/* ==========================================
   HAPUS PENGELUARAN PARKIR
========================================== */

async function hapusPengeluaranParkir(id) {

    if (!userAktif) {
        alert("Silakan login terlebih dahulu.");
        return;
    }

    if (!confirm("Apakah kamu yakin ingin menghapus transaksi ini?")) {
        return;
    }

    const { error } = await supabaseClient
        .from("pengeluaran_parkir")
        .delete()
        .eq("id", id);

    if (error) {
        console.error("Gagal menghapus parkir:", error);
        alert("Transaksi gagal dihapus: " + error.message);
        return;
    }

    daftarParkir = daftarParkir.filter(
        item => item.id !== id
    );

    tampilkanRiwayatParkir();

    alert("Transaksi berhasil dihapus.");
}


/* ==========================================
   CETAK LAPORAN PENGELUARAN PARKIR
========================================== */

function cetakLaporanParkir() {
    if (!daftarParkir || daftarParkir.length === 0) {
        alert("Belum ada data pengeluaran parkir untuk dicetak.");
        return;
    }

    const dataUrut = [...daftarParkir].sort((a, b) =>
        a.tanggal.localeCompare(b.tanggal)
    );

    let total = 0;

    const barisTabel = dataUrut.map((item, index) => {
        total += Number(item.nominal);

        const tanggal = item.tanggal.split("-").reverse().join("/");

        return `
            <tr>
                <td>${index + 1}</td>
                <td>${tanggal}</td>
                <td>${item.nopol}</td>
                <td style="text-align:right;">
                    Rp${Number(item.nominal).toLocaleString("id-ID")}
                </td>
            </tr>
        `;
    }).join("");

    const jendelaCetak = window.open("", "_blank");

    if (!jendelaCetak) {
        alert("Izinkan pop-up pada browser untuk mencetak laporan.");
        return;
    }

    jendelaCetak.document.write(`
        <!DOCTYPE html>
        <html lang="id">
        <head>
            <meta charset="UTF-8">
            <title>Laporan Pengeluaran Parkir</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 30px;
                    color: #222;
                }

                h2, p {
                    text-align: center;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 25px;
                }

                th, td {
                    border: 1px solid #777;
                    padding: 10px;
                    font-size: 12px;
                }

                th {
                    background: #e9eef2;
                }

                .total {
                    text-align: right;
                    margin-top: 20px;
                    font-size: 16px;
                }

                @media print {
                    body {
                        padding: 10px;
                    }
                }
            </style>
        </head>
        <body>
            <h2>LAPORAN PENGELUARAN PARKIR</h2>
            <p>Pusat Pengembangan Sumber Daya Manusia BKN</p>
            <hr>

            <table>
                <thead>
                    <tr>
                        <th>No.</th>
                        <th>Tanggal</th>
                        <th>Nomor Polisi</th>
                        <th>Nominal</th>
                    </tr>
                </thead>
                <tbody>
                    ${barisTabel}
                </tbody>
            </table>

            <div class="total">
                <strong>
                    Total Pengeluaran Parkir:
                    Rp${total.toLocaleString("id-ID")}
                </strong>
            </div>
        </body>
        </html>
    `);

    jendelaCetak.document.close();

    jendelaCetak.onload = function() {
        jendelaCetak.focus();
        jendelaCetak.print();
    };
}

/* ==========================================
   SIMPAN PEMBAYARAN LEMBUR DRIVER
========================================== */

document.getElementById("formLembur")
.addEventListener("submit", async function(e) {
    e.preventDefault();

    if (!userAktif) {
        alert("Silakan login terlebih dahulu.");
        return;
    }

    const tanggal =
        document.getElementById("tanggalLembur").value;

    const namaDriver =
        document.getElementById("namaDriverLembur").value.trim();

    const nominal =
        Number(document.getElementById("nominalLembur").value);

    if (!tanggal || !namaDriver || nominal <= 0) {
        alert("Mohon lengkapi tanggal, nama driver, dan nominal lembur.");
        return;
    }

    const { data, error } = await supabaseClient
        .from("dana_taktis")
        .insert([{
            user_id: userAktif.id,
            tanggal: tanggal,
            jenis: "lembur",
            nama_driver: namaDriver,
            nominal: nominal
        }])
        .select()
        .single();

    if (error) {
        console.error("Gagal menyimpan lembur:", error);
        alert("Pembayaran lembur gagal disimpan: " + error.message);
        return;
    }

    daftarDanaTaktis.push(data);

    this.reset();

    document.getElementById("tanggalLembur").value =
        tanggalDefault();

    tampilkanRiwayatLembur();
    hitungSaldoDanaTaktis();

    alert("Pembayaran lembur berhasil disimpan.");
});


/* ==========================================
   RIWAYAT LEMBUR DRIVER
========================================== */


function tampilkanRiwayatLembur() {
    const tempat =
        document.getElementById("daftarRiwayatLembur");

    const totalTempat =
        document.getElementById("totalLembur");

    if (!tempat || !totalTempat) return;

    tempat.innerHTML = "";

    const dataLembur = daftarDanaTaktis
        .filter(item => item.jenis === "lembur")
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

    let total = 0;

    if (dataLembur.length === 0) {
        tempat.innerHTML = "<p>Belum ada pembayaran lembur.</p>";
        totalTempat.textContent = "Rp0";
        return;
    }

    dataLembur.forEach(item => {
        total += Number(item.nominal);

        const baris = document.createElement("div");

        baris.style.cssText =
            "display:flex;justify-content:space-between;" +
            "align-items:center;padding:12px;" +
            "margin-bottom:8px;background:#F3F5F6;" +
            "border-radius:8px;gap:10px;flex-wrap:wrap";

        const informasi = document.createElement("div");

        informasi.innerHTML =
            `<strong>${item.nama_driver}</strong><br>` +
            (item.keterangan
                ? `<small>${item.keterangan}</small><br>`
                : "") +
            `<small>${item.tanggal}</small>`;

        const bagianKanan = document.createElement("div");

        bagianKanan.style.cssText =
            "display:flex;align-items:center;gap:12px;";

        const nominal = document.createElement("strong");

        nominal.textContent =
            "Rp" + Number(item.nominal).toLocaleString("id-ID");

        const tombolHapus = document.createElement("button");

        tombolHapus.className = "btn-delete";
        tombolHapus.textContent = "Hapus";
        tombolHapus.type = "button";

        tombolHapus.onclick = function() {
            hapusLemburDriver(item.id);
        };

        bagianKanan.appendChild(nominal);
        bagianKanan.appendChild(tombolHapus);

        baris.appendChild(informasi);
        baris.appendChild(bagianKanan);

        tempat.appendChild(baris);
    });

    totalTempat.textContent =
        "Rp" + total.toLocaleString("id-ID");
}


/* ==========================================
   HAPUS PEMBAYARAN LEMBUR DRIVER
========================================== */

async function hapusLemburDriver(id) {

    if (!userAktif) {
        alert("Silakan login terlebih dahulu.");
        return;
    }

    if (!confirm("Apakah kamu yakin ingin menghapus transaksi ini?")) {
        return;
    }

    const { error } = await supabaseClient
        .from("dana_taktis")
        .delete()
        .eq("id", id)
        .eq("jenis", "lembur");

    if (error) {
        console.error("Gagal menghapus lembur:", error);
        alert("Transaksi lembur gagal dihapus: " + error.message);
        return;
    }

    daftarDanaTaktis = daftarDanaTaktis.filter(
        item => item.id !== id
    );

    tampilkanRiwayatLembur();
    hitungSaldoDanaTaktis();

    alert("Pembayaran lembur berhasil dihapus.");
}

/* ==========================================
   PERHITUNGAN SALDO DANA TAKTIS
========================================== */

function hitungSaldoDanaTaktis() {
    const totalPemasukan = daftarDanaTaktis
        .filter(item => item.jenis === "pemasukan")
        .reduce((total, item) => total + Number(item.nominal), 0);

    const totalLembur = daftarDanaTaktis
        .filter(item => item.jenis === "lembur")
        .reduce((total, item) => total + Number(item.nominal), 0);

    const saldo = totalPemasukan - totalLembur;

    const tempatSaldo =
        document.getElementById("saldoDanaTaktis");

    if (tempatSaldo) {
        tempatSaldo.textContent =
            "Rp" + saldo.toLocaleString("id-ID");
    }
}
/* ==========================================
   CETAK LAPORAN LEMBUR DRIVER
========================================== */

function cetakLaporanLembur() {
    const dataLembur = daftarDanaTaktis
        .filter(item => item.jenis === "lembur")
        .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

    if (dataLembur.length === 0) {
        alert("Belum ada data lembur untuk dicetak.");
        return;
    }

    let total = 0;

    const barisTabel = dataLembur.map((item, index) => {
        total += Number(item.nominal);

        const tanggal = item.tanggal.split("-").reverse().join("/");

        return `
            <tr>
                <td>${index + 1}</td>
                <td>${tanggal}</td>
                <td>${item.nama_driver || "-"}</td>
                <td style="text-align:right;">
                    Rp${Number(item.nominal).toLocaleString("id-ID")}
                </td>
            </tr>
        `;
    }).join("");

    const jendelaCetak = window.open("", "_blank");

    if (!jendelaCetak) {
        alert("Izinkan pop-up pada browser untuk mencetak laporan.");
        return;
    }

    jendelaCetak.document.write(`
        <!DOCTYPE html>
        <html lang="id">
        <head>
            <meta charset="UTF-8">
            <title>Laporan Lembur Driver</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 30px;
                    color: #222;
                }
                h2, p {
                    text-align: center;
                }
                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 25px;
                }
                th, td {
                    border: 1px solid #777;
                    padding: 10px;
                    font-size: 12px;
                }
                th {
                    background: #e9eef2;
                }
                .total {
                    text-align: right;
                    margin-top: 20px;
                    font-size: 16px;
                }
                @media print {
                    body {
                        padding: 10px;
                    }
                }
            </style>
        </head>
        <body>
            <h2>LAPORAN PEMBAYARAN LEMBUR DRIVER</h2>
            <p>Pusat Pengembangan Sumber Daya Manusia BKN</p>
            <hr>

            <table>
                <thead>
                    <tr>
                        <th>No.</th>
                        <th>Tanggal</th>
                        <th>Nama Driver</th>
                        <th>Nominal</th>
                    </tr>
                </thead>
                <tbody>
                    ${barisTabel}
                </tbody>
            </table>

            <div class="total">
                <strong>
                    Total Pembayaran Lembur:
                    Rp${total.toLocaleString("id-ID")}
                </strong>
            </div>
        </body>
        </html>
    `);

    jendelaCetak.document.close();

    jendelaCetak.onload = function() {
        jendelaCetak.focus();
        jendelaCetak.print();
    };
}

/* ==========================================
   SIMPAN PEMASUKAN DANA TAKTIS
========================================== */

document.getElementById("formPemasukanTaktis")
.addEventListener("submit", async function(e) {
    e.preventDefault();

    if (!userAktif) {
        alert("Silakan login terlebih dahulu.");
        return;
    }

    const tanggal =
        document.getElementById("tanggalPemasukanTaktis").value;

    const keterangan =
        document.getElementById("keteranganTaktis").value.trim();

    const nominal =
        Number(document.getElementById("nominalPemasukanTaktis").value);

    if (!tanggal || !keterangan || nominal <= 0) {
        alert("Mohon lengkapi tanggal, keterangan, dan nominal.");
        return;
    }

    const { data, error } = await supabaseClient
        .from("dana_taktis")
        .insert([{
            user_id: userAktif.id,
            tanggal: tanggal,
            jenis: "pemasukan",
            keterangan: keterangan,
            nominal: nominal
        }])
        .select()
        .single();

    if (error) {
        console.error("Gagal menyimpan pemasukan:", error);
        alert("Pemasukan gagal disimpan: " + error.message);
        return;
    }

    daftarDanaTaktis.push(data);

    this.reset();

    document.getElementById("tanggalPemasukanTaktis").value =
        tanggalDefault();

    tampilkanRiwayatPemasukanTaktis();
    hitungSaldoDanaTaktis();

    alert("Pemasukan Dana Taktis berhasil disimpan.");
});

/* ==========================================
   RIWAYAT PEMASUKAN DANA TAKTIS
========================================== */


function tampilkanRiwayatPemasukanTaktis() {
    const tempat = document.getElementById(
        "daftarRiwayatPemasukanTaktis"
    );

    const totalTempat = document.getElementById(
        "totalPemasukanTaktis"
    );

    if (!tempat || !totalTempat) return;

    tempat.innerHTML = "";

    const dataPemasukan = daftarDanaTaktis
        .filter(item => item.jenis === "pemasukan")
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

    let total = 0;

    if (dataPemasukan.length === 0) {
        tempat.innerHTML = "<p>Belum ada pemasukan Dana Taktis.</p>";
        totalTempat.textContent = "Rp0";
        return;
    }

    dataPemasukan.forEach(item => {
        total += Number(item.nominal);

        const baris = document.createElement("div");

        baris.style.cssText =
            "display:flex;justify-content:space-between;" +
            "align-items:center;padding:12px;" +
            "margin-bottom:8px;background:#F3F5F6;" +
            "border-radius:8px;gap:10px;flex-wrap:wrap";

        const informasi = document.createElement("div");

        informasi.innerHTML =
            `<strong>${item.keterangan || "-"}</strong><br>` +
            `<small>${item.tanggal.split("-").reverse().join("/")}</small>`;

        const bagianKanan = document.createElement("div");

        bagianKanan.style.cssText =
            "display:flex;align-items:center;gap:12px;";

        const nominal = document.createElement("strong");

        nominal.textContent =
            "Rp" + Number(item.nominal).toLocaleString("id-ID");

        const tombolHapus = document.createElement("button");

        tombolHapus.className = "btn-delete";
        tombolHapus.textContent = "Hapus";
        tombolHapus.type = "button";

        tombolHapus.onclick = function() {
            hapusPemasukanDanaTaktis(item.id);
        };

        bagianKanan.appendChild(nominal);
        bagianKanan.appendChild(tombolHapus);

        baris.appendChild(informasi);
        baris.appendChild(bagianKanan);

        tempat.appendChild(baris);
    });

    totalTempat.textContent =
        "Rp" + total.toLocaleString("id-ID");
}


/* ==========================================
   HAPUS PEMASUKAN DANA TAKTIS
========================================== */

async function hapusPemasukanDanaTaktis(id) {

    if (!userAktif) {
        alert("Silakan login terlebih dahulu.");
        return;
    }

    if (!confirm("Apakah kamu yakin ingin menghapus transaksi ini?")) {
        return;
    }

    const { error } = await supabaseClient
        .from("dana_taktis")
        .delete()
        .eq("id", id)
        .eq("jenis", "pemasukan");

    if (error) {
        console.error("Gagal menghapus pemasukan:", error);
        alert("Pemasukan gagal dihapus: " + error.message);
        return;
    }

    daftarDanaTaktis = daftarDanaTaktis.filter(
        item => item.id !== id
    );

    tampilkanRiwayatPemasukanTaktis();
    hitungSaldoDanaTaktis();

    alert("Pemasukan Dana Taktis berhasil dihapus.");
}

/* ==========================================
   CETAK LAPORAN PEMASUKAN DANA TAKTIS
========================================== */

function cetakLaporanPemasukanTaktis() {
    const dataPemasukan = daftarDanaTaktis
        .filter(item => item.jenis === "pemasukan")
        .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

    if (dataPemasukan.length === 0) {
        alert("Belum ada pemasukan Dana Taktis untuk dicetak.");
        return;
    }

    let total = 0;

    const barisTabel = dataPemasukan.map((item, index) => {
        total += Number(item.nominal);

        const tanggal = item.tanggal.split("-").reverse().join("/");

        return `
            <tr>
                <td>${index + 1}</td>
                <td>${tanggal}</td>
                <td>${item.keterangan || "-"}</td>
                <td style="text-align:right;">
                    Rp${Number(item.nominal).toLocaleString("id-ID")}
                </td>
            </tr>
        `;
    }).join("");

    const jendelaCetak = window.open("", "_blank");

    if (!jendelaCetak) {
        alert("Izinkan pop-up pada browser untuk mencetak laporan.");
        return;
    }

    jendelaCetak.document.write(`
        <!DOCTYPE html>
        <html lang="id">
        <head>
            <meta charset="UTF-8">
            <title>Laporan Pemasukan Dana Taktis</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 30px;
                    color: #222;
                }

                h2, p {
                    text-align: center;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 25px;
                }

                th, td {
                    border: 1px solid #777;
                    padding: 10px;
                    font-size: 12px;
                }

                th {
                    background: #e9eef2;
                }

                .total {
                    text-align: right;
                    margin-top: 20px;
                    font-size: 16px;
                }

                @media print {
                    body {
                        padding: 10px;
                    }
                }
            </style>
        </head>
        <body>
            <h2>LAPORAN PEMASUKAN DANA TAKTIS</h2>
            <p>Pusat Pengembangan Sumber Daya Manusia BKN</p>
            <hr>

            <table>
                <thead>
                    <tr>
                        <th>No.</th>
                        <th>Tanggal</th>
                        <th>Keterangan</th>
                        <th>Nominal</th>
                    </tr>
                </thead>
                <tbody>
                    ${barisTabel}
                </tbody>
            </table>

            <div class="total">
                <strong>
                    Total Pemasukan:
                    Rp${total.toLocaleString("id-ID")}
                </strong>
            </div>
        </body>
        </html>
    `);

    jendelaCetak.document.close();

    jendelaCetak.onload = function() {
        jendelaCetak.focus();
        jendelaCetak.print();
    };
}

