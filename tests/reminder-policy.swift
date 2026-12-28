import Foundation

@main struct ReminderPolicyTest {
    static func main() {
        let c = ReminderPolicy.calendar(timeZone:TimeZone(identifier:"Asia/Kolkata")!)
        func d(_ y:Int,_ m:Int,_ day:Int,_ hour:Int=0,_ minute:Int=0)->Date {
            c.date(from:DateComponents(year:y,month:m,day:day,hour:hour,minute:minute))!
        }
        let due = ReminderPolicy.parse("2027-01-23",calendar:c)!
        let prior = ReminderPolicy.intendedAlert(due:due,calendar:c,now:d(2026,12,28))!
        precondition(prior == d(2027,1,22,9))
        let now = d(2027,1,22,12)
        precondition(ReminderPolicy.fireTime(intended:prior,now:now) == now.addingTimeInterval(5))
        precondition(ReminderPolicy.intendedAlert(due:due,calendar:c,now:d(2027,1,23,8)) != nil)
        precondition(ReminderPolicy.dueToday(due:due,calendar:c,now:d(2027,1,23,8)))
        precondition(ReminderPolicy.intendedAlert(due:due,calendar:c,now:d(2027,1,24)) == nil)
        precondition(ReminderPolicy.parse("2027-02-30",calendar:c) == nil)
        precondition(!ReminderPolicy.shouldRetryPast(intended:prior,now:now,previousFire:prior,repair:false))
        precondition(ReminderPolicy.shouldRetryPast(intended:prior,now:now,previousFire:prior,repair:true))
        let ny = ReminderPolicy.calendar(timeZone:TimeZone(identifier:"America/New_York")!)
        let spring = ReminderPolicy.parse("2027-03-15",calendar:ny)!
        let previous = ReminderPolicy.intendedAlert(due:spring,calendar:ny,now:ReminderPolicy.parse("2027-03-12",calendar:ny)!)!
        let comp = ny.dateComponents([.day,.hour],from:previous)
        precondition(comp.day == 14 && comp.hour == 9)
        print("Native reminder policy: local 9AM, missed-time catch-up, today, expired, invalid dates, repair and DST passed.")
    }
}
