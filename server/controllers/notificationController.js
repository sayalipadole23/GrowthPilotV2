const Notification = require('../models/Notification');

exports.getNotifications = async (req, res, next) => {
  try {
    const unreadOnly = req.query.unreadOnly === 'true';
    const filter = { recipientId: req.user._id };
    if (unreadOnly) filter.isRead = false;

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(80).lean(),
      Notification.countDocuments({ recipientId: req.user._id, isRead: false }),
    ]);

    return res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    next(err);
  }
};

exports.markAsRead = async (req, res, next) => {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.user._id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    if (!notif) return res.status(404).json({ success: false, message: 'Notification not found.' });
    const unreadCount = await Notification.countDocuments({ recipientId: req.user._id, isRead: false });
    return res.json({ success: true, notification: notif, unreadCount });
  } catch (err) {
    next(err);
  }
};

exports.markAllRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipientId: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return res.json({ success: true, message: 'All notifications marked as read.', unreadCount: 0 });
  } catch (err) {
    next(err);
  }
};

exports.deleteNotification = async (req, res, next) => {
  try {
    await Notification.deleteOne({ _id: req.params.id, recipientId: req.user._id });
    const unreadCount = await Notification.countDocuments({ recipientId: req.user._id, isRead: false });
    return res.json({ success: true, message: 'Notification dismissed.', unreadCount });
  } catch (err) {
    next(err);
  }
};
