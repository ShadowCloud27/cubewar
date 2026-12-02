// CubeWar savaş çekirdeği (v2 / Faz 1) — Unity C# port.
// Saf veri + yan etkisiz fonksiyonlar; sunucu otoritesi kullanır.
// AI çıktısı burada çalıştırılmaz, sadece JSON alanları okunur.
using System;
using System.Collections.Generic;
using System.Linq;

namespace CubeWar
{
    public static class Combat
    {
        public static readonly string[] ELEMENTS = { "fiziksel", "ates", "buz", "zehir", "elektrik" };

        private static readonly (string key, string el)[] ELEMENT_KEYS = new[]
        {
            ("buz", "buz"), ("kar", "buz"), ("don", "buz"), ("kristal", "buz"),
            ("ates", "ates"), ("lav", "ates"), ("alev", "ates"), ("cehennem", "ates"), ("volkan", "ates"),
            ("zehir", "zehir"), ("asit", "zehir"), ("toks", "zehir"), ("virus", "zehir"),
            ("elektrik", "elektrik"), ("yildirim", "elektrik"), ("simsek", "elektrik"), ("lazer", "elektrik")
        };

        public static string Norm(string text)
        {
            if (string.IsNullOrEmpty(text)) return "";
            return text.ToLower()
                .Replace("ç", "c").Replace("ğ", "g").Replace("ı", "i")
                .Replace("ö", "o").Replace("ş", "s").Replace("ü", "u")
                .Replace("â", "a").Replace("î", "i");
        }

        public static string ElementOf(Spec spec)
        {
            if (spec == null) return "fiziksel";
            string hay = Norm($"{spec.Label} {spec.Model} {spec.Element} {string.Join(" ", spec.Tags ?? new List<string>())}");
            foreach (var (key, el) in ELEMENT_KEYS)
            {
                if (hay.Contains(key)) return el;
            }
            return "fiziksel";
        }

        public static readonly Dictionary<string, Dictionary<string, float>> RESIST_TABLE = new()
        {
            ["ates"] = new() { ["ates"]=0.4f, ["buz"]=1.6f, ["zehir"]=0.9f, ["elektrik"]=1.0f, ["fiziksel"]=1.0f },
            ["buz"] = new() { ["buz"]=0.4f, ["ates"]=1.6f, ["zehir"]=1.0f, ["elektrik"]=1.1f, ["fiziksel"]=1.0f },
            ["zehir"] = new() { ["zehir"]=0.3f, ["ates"]=1.3f, ["buz"]=0.9f, ["elektrik"]=1.2f, ["fiziksel"]=1.0f },
            ["elektrik"] = new() { ["elektrik"]=0.3f, ["zehir"]=1.2f, ["buz"]=1.0f, ["ates"]=1.0f, ["fiziksel"]=1.0f },
            ["fiziksel"] = new() { ["fiziksel"]=1.0f, ["ates"]=1.0f, ["buz"]=1.0f, ["zehir"]=1.0f, ["elektrik"]=1.0f }
        };

        public static float ResistMultiplier(Victim victim, string element)
        {
            string vEl = victim?.Element ?? "fiziksel";
            if (!RESIST_TABLE.TryGetValue(vEl, out var row)) row = RESIST_TABLE["fiziksel"];
            return row.TryGetValue(element, out var v) ? v : 1f;
        }

        public static DamageResult CalcDamage(DamageParams p, System.Random rng = null)
        {
            rng ??= new System.Random();
            float critChance = p.CritChance > 0 ? p.CritChance : 0.15f;
            bool crit = rng.NextDouble() < critChance;
            float dmg = Math.Max(1f, p.Base);
            if (crit) dmg *= 2f;
            if (p.Headshot) dmg *= 1.5f;
            float armor = Math.Max(0f, Math.Min(0.6f, p.Victim?.Armor ?? 0f));
            dmg *= 1f - armor;
            float resist = ResistMultiplier(p.Victim, p.Element);
            dmg *= resist;
            return new DamageResult
            {
                Dmg = Math.Max(1, (int)Math.Round(dmg)),
                Crit = crit,
                Headshot = p.Headshot,
                Element = p.Element,
                Resist = resist
            };
        }

        public static float ArmorOf(Player player)
        {
            if (player?.Items == null) return 0f;
            float armor = 0f;
            foreach (var it in player.Items)
            {
                if (it.Behavior != "defense") continue;
                armor += it.Stats?.Armor ?? 0.12f;
            }
            return Math.Min(0.6f, armor);
        }

        public static string PlayerElement(Player player)
        {
            if (player?.Items == null) return "fiziksel";
            foreach (var it in player.Items)
            {
                if (it.Behavior != "defense") continue;
                string el = ElementOf(it);
                if (el != "fiziksel") return el;
            }
            return "fiziksel";
        }
    }

    // ---- data classes ----
    public class Spec
    {
        public string Label;
        public string Model;
        public string Element;
        public List<string> Tags;
    }

    public class Victim
    {
        public string Element;
        public float Armor;
    }

    public class DamageParams
    {
        public float Base;
        public string Element = "fiziksel";
        public Victim Victim;
        public bool Headshot;
        public float CritChance = 0.15f;
    }

    public class DamageResult
    {
        public int Dmg;
        public bool Crit;
        public bool Headshot;
        public string Element;
        public float Resist;
    }

    public class Stats { public float Armor; }

    public class Item
    {
        public string Behavior;
        public Stats Stats;
        public string Label;
        public string Model;
        public string Element;
        public List<string> Tags;
    }

    public class Player
    {
        public List<Item> Items;
    }
}
