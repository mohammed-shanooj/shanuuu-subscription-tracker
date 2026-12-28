import Foundation

/// Calendar-date policy for all renewal/expiry notifications. Uses the user's
/// current time zone and Gregorian billing dates, not a fixed 24-hour offset.
enum ReminderPolicy {
    static func calendar(timeZone: TimeZone = .current) -> Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = timeZone
        return c
    }
    static func parse(_ text: String, calendar: Calendar) -> Date? {
        let p = text.split(separator: "-", omittingEmptySubsequences: false)
        guard p.count == 3, p[0].count == 4, p[1].count == 2, p[2].count == 2,
              let y = Int(p[0]), let m = Int(p[1]), let d = Int(p[2]),
              let date = calendar.date(from: DateComponents(year:y,month:m,day:d,hour:12)) else { return nil }
        let check = calendar.dateComponents([.year,.month,.day],from:date)
        return check.year == y && check.month == m && check.day == d ? date : nil
    }
    static func intendedAlert(due: Date, calendar: Calendar, now: Date) -> Date? {
        let dueDay = calendar.startOfDay(for: due)
        guard dueDay >= calendar.startOfDay(for: now),
              let before = calendar.date(byAdding: .day,value:-1,to:dueDay) else { return nil }
        return calendar.date(bySettingHour:9,minute:0,second:0,of:before)
    }
    /// Catch up promptly for an alert whose one-day-before time passed but whose
    /// subscription is still due today or later.
    static func fireTime(intended: Date, now: Date) -> Date {
        intended > now ? intended : now.addingTimeInterval(5)
    }
    static func dueToday(due: Date, calendar: Calendar, now: Date) -> Bool {
        calendar.isDate(due,inSameDayAs:now)
    }
    /// An absent, previously accepted notification whose trigger time has passed
    /// may have been delivered and cleared by the user. Do not duplicate it on
    /// each foreground refresh. Explicit repair may retry it.
    static func shouldRetryPast(intended: Date, now: Date, previousFire: Date?, repair: Bool) -> Bool {
        if intended > now || repair { return true }
        return previousFire == nil || previousFire! > now
    }
}
