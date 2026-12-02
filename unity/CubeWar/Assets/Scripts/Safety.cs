// CubeWar güvenlik çekirdeği (v2.0) — Unity C# port.
// checkPrompt yalnız yerel kural tablosudur; ağ çağrısı yapmaz.
// AI'a giden her serbest metin buradan geçer.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace CubeWar
{
    public static class Safety
    {
        public static readonly string[] SAFETY_MESSAGES = new[]
        {
            "Bu içerik güvenlik kurallarına aykırı.",
            "Lütfen farklı bir ifade kullan.",
            "Bu istek işlenemez."
        };

        public const int PLAYTIME_REMINDER_MIN = 30;

        private static readonly string[] BLOCKED_WORDS = new[]
        {
            "salak", "aptal", "gerizekali", "mal", "ahmak"
        };

        // Sohbet mesajını maskeler: küfürleri *** ile değiştirir.
        public static string MaskChat(string text)
        {
            if (string.IsNullOrEmpty(text)) return text;
            string result = text;
            foreach (var w in BLOCKED_WORDS)
            {
                result = Regex.Replace(result, Regex.Escape(w), "***", RegexOptions.IgnoreCase);
            }
            return result;
        }

        // Üretim metnini kontrol eder: güvenli mi?
        public static (bool safe, string reason) CheckPrompt(string text)
        {
            if (string.IsNullOrEmpty(text)) return (false, "empty");
            string lower = text.ToLower();
            foreach (var w in BLOCKED_WORDS)
            {
                if (lower.Contains(w)) return (false, "unsafe");
            }
            if (text.Length > 200) return (false, "too_long");
            return (true, null);
        }
    }
}
