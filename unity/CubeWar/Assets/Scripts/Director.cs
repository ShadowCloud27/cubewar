// CubeWar yönetmen çekirdeği (v2.1) — Unity C# port.
// Saf dalga fonksiyonları; room.features.director === false iken ne dalga verimi ne destek paketi uygulanır.
using System;
using System.Collections.Generic;
using System.Linq;

namespace CubeWar
{
    public static class Director
    {
        // Turun kaçıncı dalgasında olduğumuzu (0..1 oran) hesaplar.
        public static int WaveAt(float ratio)
        {
            if (ratio < 0.25f) return 0;
            if (ratio < 0.5f) return 1;
            if (ratio < 0.75f) return 2;
            return 3;
        }

        // Destek paketi düşme noktaları: en az 2 canlı oyuncu, en az 15 m aralık.
        public static List<(float x, float z)> SupplySpots(List<(float x, float z)> players, int count)
        {
            var spots = new List<(float x, float z)>();
            if (players == null || players.Count < 2) return spots;
            // Basit: oyuncuların ortalamasından uzak noktalar
            float cx = players.Average(p => p.x);
            float cz = players.Average(p => p.z);
            foreach (var p in players)
            {
                float dx = p.x - cx, dz = p.z - cz;
                float dist = (float)Math.Sqrt(dx * dx + dz * dz);
                if (dist > 15f && spots.Count < count)
                    spots.Add(p);
            }
            return spots;
        }

        // Nefes alma (breathe) hazır mı: son nefesten 30 sn geçti mi?
        public static bool BreatheReady(float lastBreatheTime, float now)
        {
            return (now - lastBreatheTime) >= 30f;
        }

        // Nefes efekti: hafif can yenileme + kısa hız artışı.
        public static (float heal, float speedBoost, float duration) BreathEffect()
        {
            return (5f, 1.2f, 3f);
        }
    }
}
